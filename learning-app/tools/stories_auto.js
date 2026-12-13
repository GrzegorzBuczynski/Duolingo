/**
 * Automatyczne opowiesci przez `delegate`: losowa pula swiezych slow -> opowiesc -> korekta -> kontrola -> zapis w kursie
 * i na liscie sledzacej (tools/story_words.js). Opowiesc powstaje raz (jezyk oryginalu zmienia sie EN -> ES -> FR),
 * a potem dostaje wersje w dwoch pozostalych jezykach: pojecia sa wspolne, wiec te same slowa zaliczaja sie wszedzie.
 * Agent czyta tylko raport z konsoli i probke.
 *
 * Uzycie (z learning-app/):
 *   node tools/stories_auto.js write <A1|A2|B1|B2|all> <ile> [--cel 1] - do <ile> nowych historii na poziom, od razu
 *     z wersjami; konczy wczesniej, gdy 80% slow poziomu ma juz score = cel (1, 2 albo 3)
 *   node tools/stories_auto.js versions                        - brakujace wersje EN/ES/FR istniejacych opowiesci
 *   node tools/stories_auto.js translate                       - brakujace opowiesci kursow en_es, en_fr, es_fr, fr_es
 *   (--rownolegle N - ile zlecen naraz, domyslnie 8)
 * Potem: node tools/tts.js stories (nagrania), node tools/course.js check, restart backendu.
 *
 * Polecenia dla modelu: tools/story-words/polecenia/*.txt. Model odpowiada {"NIEMOZLIWE": "powod"}, gdy z puli nie da sie
 * ulozyc historii - program losuje wtedy inna pule (najwyzej ATTEMPTS prob). Surowe odpowiedzi: tmp/zlecenia/auto/.
 */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const { wordKey, words } = require('./tts')
const { importStories } = require('./stories_import')
const { importTranslated, loadStories } = require('./stories_translate')
const W = require('./story_words')

const ROOT = path.join(__dirname, '..', '..')
const WORK_DIR = 'tmp/zlecenia/auto' // wzgledem ROOT, poza gitem
const PROMPTS = path.join(__dirname, 'story-words', 'polecenia')
const PYTHON = process.env.PYTHON || 'python'
// Pelne "myslenie" modelu: przy low opowiesci byly niespojne i z bledami jezyka (decyzja wlasciciela: nie oszczedzac)
const REASONING = 'high'
const PORTION = 3 // opowiesci na poziom w jednej fali (po jednej w kazdym jezyku oryginalu); potem zliczanie slow i nowe losowanie
const ATTEMPTS = 3 // proby napisania opowiesci (za kazdym razem nowa pula)
const BATCH = 24 // wersje i tlumaczenia zapisywane co tyle zlecen - przerwanie nie gubi calosci
const REVIEWS = 2 // korekta, druga tylko gdy w slowniczku dalej brakuje hasel
const LANGS = Object.keys(W.COURSES)
const VERSION_WORDS = 0.7 // jaka czesc slow oryginalu musi zostac w wersji (nie wiecej niz minimum poziomu)
const LANG_NAMES = { en: 'angielski', es: 'hiszpański', fr: 'francuski' }
const TARGETS = { en: [['en_es', 'es'], ['en_fr', 'fr']], es: [['es_fr', 'fr']], fr: [['fr_es', 'es']] }
const STYLE = {
  A1: 'zdania po 4–9 słów, czas teraźniejszy',
  A2: 'zdania po 6–12 słów, także proste czasy przeszłe i przyszły',
  B1: 'zdania po 9–15 słów, różne czasy, proste zdania podrzędne i warunkowe',
  B2: 'zdania po 12–20 słów, zdania złożone, strona bierna, tryb łączący lub warunkowy, mowa zależna',
}
// urozmaicenie: bez tego model wraca do tych samych bohaterow i fabul
const GENRES = ['humor', 'zagadka', 'przygoda', 'rodzina', 'praca', 'podróż', 'przyjaźń', 'sport', 'nauka', 'sąsiedzi', 'niespodzianka', 'nieporozumienie']
const LETTERS = 'ABCDEFGHIJKLMNOPRSTVZ'

const pick = (list) => list[Math.floor(Math.random() * list.length)]
const prompt = (name) => fs.readFileSync(path.join(PROMPTS, `${name}.txt`), 'utf8')
const usage = { calls: 0, tokensIn: 0, tokensOut: 0, cost: 0 }
let parallel = 8

const chunks = (list) => Array.from({ length: Math.ceil(list.length / BATCH) }, (_, i) => list.slice(i * BATCH, (i + 1) * BATCH))

/** Wysyla zlecenia [{ name, task }] rownolegle; zwraca Map name -> odpowiedz (bez nieudanych). */
function send(kind, jobs) {
  if (!jobs.length) return new Map()
  const outDir = `${WORK_DIR}/${kind}`
  fs.mkdirSync(path.join(ROOT, outDir), { recursive: true })
  const jobsFile = path.join(ROOT, outDir, `jobs-${process.pid}.json`)
  const system = prompt(kind)
  fs.writeFileSync(jobsFile, JSON.stringify({ outDir, parallel, reasoning: REASONING, jobs: jobs.map((j) => ({ ...j, system })) }), 'utf8')
  const res = spawnSync(PYTHON, [path.join(__dirname, 'delegate_batch.py'), jobsFile], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
  fs.rmSync(jobsFile, { force: true })
  if (res.status !== 0) throw new Error('delegate_batch: ' + (res.stderr || res.stdout).trim().slice(-500))
  const report = JSON.parse(res.stdout.trim().split('\n').pop())
  for (const k of Object.keys(usage)) usage[k] += report[k]
  for (const [name, why] of Object.entries(report.failed)) console.log(`  [${kind}] ${name}: ${why}`)
  return new Map(report.ok.map((name) => [name, fs.readFileSync(path.join(ROOT, outDir, `${name}.txt`), 'utf8')]))
}

/** Odpowiedz modelu (blok json) -> obiekt; null, gdy to nie jest poprawny JSON. */
function parseAnswer(text) {
  try {
    const data = JSON.parse(text.trim().replace(/^`{3}\w*\s*/, '').replace(/\s*`{3}$/, ''))
    return data && typeof data === 'object' ? data : null
  } catch (e) {
    return null
  }
}

/** Slowniczek z kluczami jak w aplikacji (wordKey), bez pustych hasel. */
function cleanGlossary(glossary) {
  return Object.fromEntries(Object.entries(glossary || {})
    .map(([k, t]) => [wordKey(k), String(t || '').trim()]).filter(([k, t]) => k && t))
}

const numbered = (sentences) => Object.fromEntries(sentences.map((s, i) => [i + 1, s]))

function writeTask(order) {
  const { min, sentences } = W.PLAN[order.level]
  return JSON.stringify({
    lang: LANG_NAMES[order.lang],
    level: order.level,
    style: STYLE[order.level],
    sentences: sentences.join('-'),
    min,
    mood: pick(GENRES),
    heroLetter: pick(LETTERS),
    words: wordList(order),
  })
}

const wordList = (order) => order.words.filter((c) => c[order.lang] && c[order.lang] !== '-').map((c) => ({ id: c.id, word: c[order.lang], pl: c.pl }))

function toStory(order, answer) {
  return {
    title: String(answer.title || '').trim(),
    lang: order.lang,
    level: order.level,
    used: answer.used || {},
    sentences: (answer.sentences || []).map((pair) => [].concat(pair).map((t) => String(t || '').trim())),
    glossary: cleanGlossary(answer.glossary),
  }
}

/** Poprawki korektora (tylko zmiany). */
function applyReview(story, answer) {
  if (!answer) return
  if (answer.title && !/bez zmian/i.test(answer.title)) story.title = String(answer.title).trim()
  for (const [no, pair] of Object.entries(answer.sentences || {})) {
    if (story.sentences[no - 1] && Array.isArray(pair) && pair.length === 2 && pair.every(Boolean)) story.sentences[no - 1] = pair
  }
  Object.assign(story.glossary, cleanGlossary(answer.glossary))
}

function trimGlossary(story) {
  const inText = new Set(story.sentences.flatMap(([text]) => words(text)))
  story.glossary = Object.fromEntries(Object.entries(story.glossary).filter(([k]) => inText.has(k)))
}

/** Korekta, kontrola i zapis; items: [{ name, order, story }]. Zwraca pozycje odrzucone z powodem (why). */
function finish(items) {
  for (let round = 1; round <= REVIEWS; round++) {
    const todo = round === 1 ? items : items.filter((x) => W.missingGlossary(x.story).length)
    const answers = send('popraw', todo.map(({ name, story }) => ({
      name: `${name}_k${round}`,
      task: JSON.stringify({
        lang: LANG_NAMES[story.lang],
        level: story.level,
        title: story.title,
        sentences: numbered(story.sentences),
        missing: W.missingGlossary(story),
        glossary: story.glossary,
      }),
    })))
    todo.forEach(({ name, story }) => { if (answers.has(`${name}_k${round}`)) applyReview(story, parseAnswer(answers.get(`${name}_k${round}`))) })
  }
  const rejected = []
  for (const item of items) {
    const { order, story } = item
    trimGlossary(story)
    const errs = W.problems(story, order, order.lang)
    if (errs.length) {
      rejected.push({ ...item, why: errs.join('; ') })
      continue
    }
    const numbers = W.loadCourse(order.lang).stories.map((s) => Number((/_story_(\d+)$/.exec(s.id) || [])[1] || 0))
    story.id = `${order.lang}_story_${Math.max(0, ...numbers) + 1}`
    const n = quiet(() => { importStories(W.COURSES[order.lang], [story]); return W.record(order.lang, story, order) })
    console.log(`  + ${story.id} ${order.level} „${story.title}”: zdan ${story.sentences.length}, slow z puli ${n.pool}/${order.words.length}, slow poziomu ${n.all}`)
  }
  return rejected
}

// importy wypisuja wlasne raporty - tu wystarcza jedna linia na opowiesc
function quiet(fn) {
  const log = console.log
  console.log = () => {}
  try { return fn() } finally { console.log = log }
}

/** Nastepna fala: najwyzej PORTION opowiesci na poziom, zeby kazde losowanie widzialo juz policzone slowa. */
function takeWave(queue) {
  const count = {}
  const wave = queue.filter((s) => {
    count[s.level] = (count[s.level] || 0) + 1
    return count[s.level] <= PORTION
  })
  return [wave, queue.filter((s) => !wave.includes(s))]
}

function writeWave(wave, run, sum) {
  const taken = new Set()
  const orders = wave.map((s) => ({ ...s, name: `${run}_${s.lang}_${s.level}_${s.no}_p${s.attempt}`, words: W.draw(s.level, undefined, taken) }))
  const answers = send('napisz', orders.map((o) => ({ name: o.name, task: writeTask(o) })))
  const items = []
  const again = []
  for (const order of orders) {
    if (!answers.has(order.name)) {
      sum.failed++
      again.push(order)
      continue
    }
    const answer = parseAnswer(answers.get(order.name)) || {}
    const story = toStory(order, answer)
    // braki w slowniczku uzupelni korekta, reszta bledow = nowa proba bez placenia za korekte
    const errs = W.problems(story, order, order.lang).filter((e) => !e.startsWith('bez hasla'))
    if (answer.NIEMOZLIWE) {
      sum.impossible++
      console.log(`  [NIEMOZLIWE] ${order.name}: ${answer.NIEMOZLIWE}`)
      again.push(order)
    } else if (errs.length) {
      sum.rejected++
      console.log(`  [ODRZUCONE] ${order.name}: ${errs.join('; ')}`)
      again.push(order)
    } else items.push({ name: order.name, order, story })
  }
  const rejected = finish(items)
  rejected.forEach((x) => console.log(`  [ODRZUCONE po korekcie] ${x.name}: ${x.why}`))
  sum.rejected += rejected.length
  sum.done += items.length - rejected.length
  return [...again, ...rejected.map((x) => x.order)]
    .map(({ lang, level, no, attempt }) => ({ lang, level, no, attempt: attempt + 1 }))
    .filter((s) => s.attempt <= ATTEMPTS)
}

function cmdWrite(levels, count, goal) {
  const run = Date.now().toString(36)
  const sum = { done: 0, impossible: 0, rejected: 0, failed: 0 }
  let queue = levels.flatMap((level) => Array.from({ length: count }, (_, i) => ({ lang: LANGS[i % LANGS.length], level, no: i + 1, attempt: 1 })))
  const all = queue.length
  for (let n = 1; queue.length; n++) {
    const open = levels.filter((level) => (W.levelTarget(level) || Infinity) <= goal)
    levels.filter((level) => !open.includes(level) && queue.some((s) => s.level === level)).forEach((level) => console.log(`${level}: cel ${goal} osiagniety`))
    queue = queue.filter((s) => open.includes(s.level))
    if (!queue.length) break
    const [wave, rest] = takeWave(queue)
    console.log(`Fala ${n}: ${wave.length} opowiesci, w kolejce ${rest.length}`)
    queue = [...writeWave(wave, run, sum), ...rest]
    cmdVersions() // przed nastepnym losowaniem: slowa licza sie we wszystkich jezykach
  }
  console.log(`Napisane ${sum.done}/${all}; niemozliwe ${sum.impossible}, odrzucone ${sum.rejected}, bez odpowiedzi ${sum.failed}`)
}

/** Oryginaly bez wersji w ktoryms jezyku: [{ from, lang, story (z kursu), words (id) }]. */
function missingVersions() {
  const tracks = LANGS.map((lang) => [lang, W.loadTrack(lang).stories])
  return tracks.flatMap(([srcLang, stories]) => {
    const texts = new Map(loadStories(W.COURSES[srcLang]).map((s) => [s.id, s]))
    return Object.entries(stories).filter(([id, t]) => !t.from && texts.has(id)).flatMap(([id, t]) => (
      tracks.filter(([lang, other]) => lang !== srcLang && !Object.values(other).some((o) => o.from === id))
        .map(([lang]) => ({ from: id, lang, story: texts.get(id), words: t.words }))))
  })
}

/** Wersje opowiesci w pozostalych jezykach nauki; braki liczone z listy, wiec mozna ponawiac. */
function cmdVersions() {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const todo = missingVersions()
    if (!todo.length) return
    console.log(` Wersje w innych jezykach, proba ${attempt}: ${todo.length}`)
    chunks(todo).forEach(writeVersions)
  }
}

function writeVersions(todo) {
  const concepts = new Map(W.loadConcepts().map((c) => [c.id, c]))
  const orders = todo.map(({ from, lang, story, words: ids }) => {
    const order = { name: `${from}_${lang}`, from, lang, level: story.level, count: story.sentences.length, words: ids.map((id) => concepts.get(id)).filter((c) => c[lang] && c[lang] !== '-') }
    return { ...order, source: story, min: Math.min(W.PLAN[story.level].min, Math.floor(order.words.length * VERSION_WORDS)) }
  })
  const answers = send('wersja', orders.map((o) => ({
    name: o.name,
    task: JSON.stringify({
      from: LANG_NAMES[o.source.lang],
      lang: LANG_NAMES[o.lang],
      level: o.level,
      style: STYLE[o.level],
      title: o.source.title,
      sentences: numbered(o.source.sentences.map((s) => [s.text, s.translation])),
      words: wordList(o),
    }),
  })))
  const items = orders.filter((o) => answers.has(o.name)).map((order) => {
    const answer = parseAnswer(answers.get(order.name)) || {}
    const sentences = order.source.sentences.map((s, i) => [(answer.sentences || {})[i + 1], s.translation])
    return { name: order.name, order, story: toStory(order, { ...answer, title: order.source.title, sentences }) }
  })
  const valid = items.filter(({ story, order, name }) => {
    const errs = W.problems(story, order, order.lang).filter((e) => !e.startsWith('bez hasla'))
    if (errs.length) console.log(`  [ODRZUCONE] ${name}: ${errs.join('; ')}`)
    return !errs.length
  })
  finish(valid).forEach((x) => console.log(`  [ODRZUCONE po korekcie] ${x.name}: ${x.why}`))
}

/** Ta sama opowiesc w jezyku target (jej zdania sa gotowym tlumaczeniem) albo undefined. */
function sibling(story, target) {
  const track = (lang) => W.loadTrack(lang).stories
  const root = track(story.lang)[story.id]?.from || story.id
  const id = Object.entries(track(target)).find(([key, t]) => key === root || t.from === root)?.[0]
  return id && loadStories(W.COURSES[target]).find((s) => s.id === id)
}

/** Wersje opowiesci dla kursow z innym jezykiem wyjsciowym; braki liczone z kursow, wiec mozna ponawiac. */
function cmdTranslate() {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const todo = Object.entries(TARGETS).flatMap(([lang, targets]) => {
      const source = loadStories(W.COURSES[lang])
      return targets.flatMap(([kurs, target]) => {
        const have = new Set(loadStories(kurs).map((s) => s.id))
        return source.filter((s) => !have.has(s.id)).map((s) => ({ name: `${kurs}_${s.id}`, kurs, target, src: W.COURSES[lang], story: s, same: sibling(s, target) }))
      })
    })
    if (!todo.length) break
    console.log(`Tlumaczenia, proba ${attempt}: ${todo.length}`)
    const saved = chunks(todo).reduce((n, part) => n + translateBatch(part), 0)
    console.log(`  zapisane ${saved}/${todo.length}`)
  }
}

/** Zwraca liczbe zapisanych. */
function translateBatch(todo) {
  const answers = send('przetlumacz', todo.map(({ name, target, story, same }) => ({
    name,
    task: JSON.stringify({
      lang: LANG_NAMES[story.lang],
      target: LANG_NAMES[target],
      title: story.title,
      // z gotowa wersja w jezyku docelowym tlumaczymy tylko tytul i slowniczek
      ...(same ? { translatedSentences: numbered(same.sentences.map((s) => s.text)) } : {}),
      sentences: numbered(story.sentences.map((s) => [s.text, s.translation])),
      glossary: Object.fromEntries(Object.entries(story.glossary).map(([k, g]) => [k, g.t])),
    }),
  })))
  let saved = 0
  for (const { name, kurs, src, story, same } of todo) {
    if (!answers.has(name)) continue
    const a = parseAnswer(answers.get(name)) || {}
    const translated = same ? numbered(same.sentences.map((s) => s.text)) : a.sentences || {}
    const glossary = cleanGlossary(a.glossary)
    const item = {
      id: story.id,
      title: a.title,
      sentences: story.sentences.map((s, i) => [s.text, translated[i + 1]]),
      glossary: Object.fromEntries(Object.keys(story.glossary).map((k) => [k, glossary[k]])),
    }
    const bad = quiet(() => importTranslated(src, kurs, [item]))
    if (bad.length) console.log(`  [ODRZUCONE] ${kurs}/${bad.slice(0, 3).join('; ')}${bad.length > 3 ? ` (+${bad.length - 3})` : ''}`)
    else saved++
  }
  return saved
}

function main() {
  const args = process.argv.slice(2)
  const option = (name, fallback) => {
    const p = args.indexOf(name)
    return p >= 0 ? Number(args.splice(p, 2)[1]) || fallback : fallback
  }
  parallel = option('--rownolegle', parallel)
  const goal = option('--cel', 1)
  const [cmd, level, count] = args
  const levels = level === 'all' ? Object.keys(W.PLAN) : [level]
  const started = Date.now()
  if (cmd === 'write' && levels.every((l) => W.PLAN[l]) && Number(count) > 0) cmdWrite(levels, Number(count), goal)
  else if (cmd === 'versions') cmdVersions()
  else if (cmd === 'translate') cmdTranslate()
  else {
    console.log('Uzycie: node tools/stories_auto.js write <A1|A2|B1|B2|all> <ile> [--cel 1] | versions | translate [--rownolegle N]')
    process.exitCode = 1
    return
  }
  quiet(W.cmdList)
  W.cmdStatus()
  console.log(`delegate: wywolan ${usage.calls}, tokeny ${usage.tokensIn} wej. / ${usage.tokensOut} wyj., koszt $${usage.cost.toFixed(4)}, czas ${Math.round((Date.now() - started) / 60000)} min`)
}

module.exports = { finish, usage }

if (require.main === module) main()
