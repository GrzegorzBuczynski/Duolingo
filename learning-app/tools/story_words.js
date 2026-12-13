/**
 * Lista sledzaca: ktore slowa poziomu wystapily w opowiesciach. Score = liczba roznych opowiesci tego poziomu ze slowem
 * (osobno na jezyk). Dane: tools/story-words/<jezyk>.json { stories: { id: { level, from, words } } (from - oryginal,
 * z ktorego powstala wersja w tym jezyku), skipped: { id: ile razy
 * slowo bylo w puli i nie zostalo uzyte } }; czytelna lista: tools/story-words/lista.csv. Opowiesci z puli slow
 * pisze, sprawdza i zapisuje tools/stories_auto.js.
 *
 * Uzycie (z learning-app/):
 *   node tools/story_words.js status [lang]               - ile slow ma score 0, 1, 2, 3+ i ile brakuje do celu
 *   node tools/story_words.js draw <poziom> [ile]         - losowa pula slow o najnizszym score (podglad)
 *   node tools/story_words.js scan <lang>                 - dopisuje opowiesci dodane recznie, usuwa skasowane
 *   node tools/story_words.js list                        - zapisuje lista.csv
 *   node tools/story_words.js check                       - zgodnosc listy z kursami
 */
const fs = require('fs')
const path = require('path')
const { wordKey, words } = require('./tts')

const CONTENT_DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content')
const COURSES = { en: 'english', es: 'es_pl', fr: 'fr_pl' }
const COLUMN = { en: 2, es: 3, fr: 4 } // kolumny tabeli: 0 ID, 1 PL, 2 EN, 3 ES, 4 FR, 5 POZIOM
// pool - ile slow dostaje autor, min - ile musi uzyc; im wyzszy poziom, tym dluzsza opowiesc
const PLAN = {
  A1: { pool: 20, min: 5, sentences: [8, 10] },
  A2: { pool: 40, min: 8, sentences: [11, 14] },
  B1: { pool: 60, min: 10, sentences: [15, 18] },
  B2: { pool: 80, min: 15, sentences: [20, 25] },
}
const MAX_TARGET = 3
// Cel jest osiagniety, gdy tyle slow poziomu ma wymagany score; reszta (rzadkie slowa, liczebniki), z ktorej trudno
// ulozyc historie, moze zostac bez opowiesci - ktore to slowa, pokazuje licznik pominiec
const COVERAGE = 0.8
const TRACK_DIR = path.join(__dirname, 'story-words')
const VOCAB = path.join(__dirname, 'vocab', 'slownictwo_1.txt')
const ENDINGS = { en: ['s', 'es', 'd', 'ed', 'ing'], es: ['s', 'es', 'e', 'x'], fr: ['s', 'es', 'e', 'x'] }
const ARTICLES = new Set(['el', 'la', 'los', 'las', 'le', 'les', 'un', 'una', 'une', 'the', 'a', 'an', 'to'])

function band(level) {
  return String(level || '').split('.')[0]
}

let CACHE = null
function loadConcepts() {
  if (CACHE) return CACHE
  const out = []
  let cat = ''
  for (const line of fs.readFileSync(VOCAB, 'utf8').split(/\r?\n/)) {
    const l = line.trim()
    if (!l || l.startsWith('//')) continue
    if (l.startsWith('#')) { cat = l.split('|')[0].trim(); continue }
    const p = l.split('|').map((x) => x.trim())
    out.push({ id: p[0] || '', pl: p[1] || '', en: p[COLUMN.en] || '', es: p[COLUMN.es] || '', fr: p[COLUMN.fr] || '', level: p[5] || '', category: cat })
  }
  CACHE = out
  return out
}

function conceptsFor(lang, lvl) {
  return loadConcepts().filter((c) => band(c.level) === lvl && c[lang] && c[lang] !== '-')
}

function scores(track, lvl) {
  const m = new Map()
  for (const s of Object.values(track.stories || {})) {
    if (band(s.level) !== lvl) continue
    for (const w of s.words || []) m.set(w, (m.get(w) || 0) + 1)
  }
  return m
}

/** Najmniejszy cel (1..MAX_TARGET), ktorego nie osiagnelo jeszcze COVERAGE slow; null = poziom gotowy. values - score slow. */
function currentTarget(values) {
  for (let t = 1; t <= MAX_TARGET; t++) if (values.filter((v) => v < t).length > values.length * (1 - COVERAGE)) return t
  return null
}

function plain(t) {
  return String(t || '').replace(/\([^)]*\)/g, ' ')
}

function stripEl(t) {
  return t.replace(/^(?:l|d|qu|j|s|n|m|t|c)['’]/i, '')
}

function deacc(t) {
  return stripEl(String(t).toLowerCase()).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/** Warianty hasla jako tablice tokenow; bez tresci w nawiasach, po podziale na ',' i '/'. */
function variants(text) {
  const out = []
  for (const v of plain(text).split(/[,/]/)) {
    const toks = words(v)
    if (!toks.length) continue
    let cut = null
    if (ARTICLES.has(toks[0].toLowerCase())) cut = toks.slice(1)
    else if (/^l['’]/i.test(toks[0])) cut = [toks[0].replace(/^l['’]/i, ''), ...toks.slice(1)]
    out.push(cut && cut.length ? cut : toks)
  }
  return out
}

function sameWord(a, b) {
  const x = deacc(a), y = deacc(b)
  if (x === y) return true
  const n = Math.min(x.length, y.length)
  const need = Math.max(3, Math.ceil(0.6 * n))
  let p = 0
  while (p < n && x[p] === y[p]) p++
  return p >= need
}

function glossMatches(gloss, pl) {
  if (!gloss) return false
  const a = words(gloss).map((t) => stripEl(t.toLowerCase())).filter((t) => t.length >= 3)
  const b = words(plain(pl)).map((t) => stripEl(t.toLowerCase())).filter((t) => t.length >= 3)
  return a.some((x) => b.some((y) => sameWord(x, y)))
}

function seqIn(seq, tokens) {
  outer: for (let i = 0; i + seq.length <= tokens.length; i++) {
    for (let k = 0; k < seq.length; k++) if (stripEl(wordKey(tokens[i + k])) !== stripEl(wordKey(seq[k]))) continue outer
    return true
  }
  return false
}

function glossOf(story) {
  const g = {}
  for (const [k, v] of Object.entries(story.glossary || {})) {
    const key = wordKey(k)
    g[key] = v
    if (!(stripEl(key) in g)) g[stripEl(key)] = v
  }
  return g
}

/** 'missing' - formy nie ma w zdaniach, 'ok' - rozpoznanie hasla lub slowniczka, inaczej 'doubt'. */
function confirmForm(story, concept, lang, form) {
  const formToks = words(form)
  if (!story.sentences.some((s) => seqIn(formToks, words(s[0])))) return 'missing'
  const gloss = glossOf(story)
  for (const v of variants(concept[lang])) {
    if (v.every((t) => formToks.some((f) => sameWord(t, f)))) return 'ok'
  }
  for (const f of formToks) {
    if (glossMatches(gloss[wordKey(f)], concept.pl)) return 'ok'
  }
  return 'doubt'
}

/** Czy tokeny roznia sie tylko prosta koncowka (w dowolna strone). */
function inflEnd(a, b, endings) {
  const n = Math.min(a.length, b.length)
  if (!n || a.slice(0, n) !== b.slice(0, n)) return false
  const rest = a.length > b.length ? a.slice(n) : b.slice(n)
  return endings.includes(rest)
}

/** Pojecia obecnego w zdaniach bez podpowiedzi: wystapienie kolejno + potwierdzenie w slowniczku. */
function detect(story, concepts, lang) {
  const endings = ENDINGS[lang] || ENDINGS.en
  const gloss = glossOf(story)
  const out = []
  for (const c of concepts) {
    let hit = false
    for (const v of variants(c[lang])) {
      for (const s of story.sentences) {
        const toks = words(s[0])
        for (let i = 0; i + v.length <= toks.length && !hit; i++) {
          const matched = []
          for (let k = 0; k < v.length; k++) {
            const a = deacc(v[k]), b = deacc(toks[i + k])
            if (a !== b && !inflEnd(a, b, endings)) break
            matched.push(toks[i + k])
          }
          if (matched.length === v.length && matched.some((t) => glossMatches(gloss[wordKey(t)], c.pl))) hit = true
        }
        if (hit) break
      }
      if (hit) break
    }
    if (hit) out.push(c.id)
  }
  return out
}

/** Pojecia z puli potwierdzone w tekscie (used: { idPojecia: forma }). */
function confirmedWords(story, order, lang) {
  return order.words.filter((c) => story.used[c.id] && confirmForm(story, c, lang, story.used[c.id]) === 'ok').map((c) => c.id)
}

/** Slowa zdan bez hasla w slowniczku. */
function missingGlossary(story) {
  const gloss = new Set(Object.entries(story.glossary).filter(([, t]) => String(t || '').trim()).map(([k]) => wordKey(k)))
  return [...new Set(story.sentences.flatMap(([text]) => words(text)))].filter((w) => !gloss.has(w))
}

/**
 * Bledy blokujace zapis opowiesci; pusta tablica = mozna zapisac. order: { level, words: [pojecia] }, a dla wersji
 * w innym jezyku takze min i count (liczba zdan oryginalu).
 */
function problems(story, order, lang) {
  const plan = PLAN[order.level]
  const min = order.min ?? plan.min
  const [lo, hi] = order.count ? [order.count, order.count] : [plan.sentences[0] - 1, plan.sentences[1] + 3]
  const errs = []
  if (!story.title) errs.push('brak tytulu')
  if (story.sentences.length < lo || story.sentences.length > hi) errs.push(`zdan ${story.sentences.length} (ma byc ${lo}-${hi})`)
  if (story.sentences.some((s) => s.length !== 2 || s.some((t) => !t))) errs.push('zdanie bez tekstu lub tlumaczenia')
  else {
    const missing = missingGlossary(story)
    if (missing.length) errs.push(`bez hasla: ${missing.slice(0, 8).join(', ')}`)
    const n = confirmedWords(story, order, lang).length
    if (n < min) errs.push(`slow z puli ${n} (min. ${min})`)
  }
  return errs
}

function shuffled(list) {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Pojecia poziomu z najnizszym score sposrod jezykow i liczba pominiec: [{ c, score, skipped }]. */
function levelState(level) {
  const tracks = Object.keys(COURSES).map((lang) => {
    const track = loadTrack(lang)
    return { lang, sm: scores(track, level), skipped: track.skipped || {} }
  })
  return loadConcepts().filter((c) => band(c.level) === level).map((c) => {
    const n = tracks.filter(({ lang }) => c[lang] && c[lang] !== '-').map(({ sm }) => sm.get(c.id) || 0)
    return { c, score: n.length ? Math.min(...n) : MAX_TARGET, skipped: tracks.reduce((a, t) => a + (t.skipped[c.id] || 0), 0) }
  })
}

const levelTarget = (level) => currentTarget(levelState(level).map((x) => x.score))

/**
 * Losowa pula pojec wspolna dla wszystkich jezykow: slowa, ktorym brakuje jednej opowiesci do biezacego celu, najpierw te
 * najrzadziej pomijane przez autora. Na koncu slowa zostawione przy poprzednim celu i te z celem juz osiagnietym.
 * taken (Set id) - zajete przez inne zlecenia tej samej fali.
 */
function draw(level, size = PLAN[level].pool, taken = new Set()) {
  const state = levelState(level)
  const target = currentTarget(state.map((x) => x.score)) || MAX_TARGET
  const order = (x) => (x.score === target - 1 ? 0 : x.score < target - 1 ? 1 : 2)
  const free = shuffled(state.filter((x) => x.score < MAX_TARGET && !taken.has(x.c.id)))
  const pool = free.sort((a, b) => order(a) - order(b) || a.skipped - b.skipped).slice(0, size).map((x) => x.c)
  pool.forEach((c) => taken.add(c.id))
  return shuffled(pool)
}

/**
 * Zapis opowiesci na liscie: slowa z puli + inne slowa poziomu znalezione w tekscie. order.from - id oryginalu, gdy to
 * wersja w innym jezyku. Zwraca { pool, all }.
 */
function record(lang, story, order) {
  const track = loadTrack(lang)
  const confirmed = confirmedWords(story, order, lang)
  const all = [...new Set([...confirmed, ...detect(story, conceptsFor(lang, band(story.level)), lang)])]
  track.stories[story.id] = { level: story.level, ...(order.from ? { from: order.from } : {}), words: all }
  track.skipped = track.skipped || {}
  for (const c of order.words) if (!order.from && !all.includes(c.id)) track.skipped[c.id] = (track.skipped[c.id] || 0) + 1
  saveTrack(lang, track)
  return { pool: confirmed.length, all: all.length }
}

function trackPath(lang) { return path.join(TRACK_DIR, `${lang}.json`) }
function loadTrack(lang) {
  const f = trackPath(lang)
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { lang, stories: {} }
}
function saveTrack(lang, track) {
  fs.mkdirSync(TRACK_DIR, { recursive: true })
  fs.writeFileSync(trackPath(lang), JSON.stringify(track, null, 1) + '\n', 'utf8')
}
function loadCourse(lang) {
  return JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, COURSES[lang], 'course.json'), 'utf8'))
}

function cmdStatus(lang) {
  for (const l of (lang ? [lang] : Object.keys(COURSES))) {
    const track = loadTrack(l)
    for (const lvl of Object.keys(PLAN)) {
      const cons = conceptsFor(l, lvl)
      const sm = scores(track, lvl)
      const all = Object.values(track.stories || {}).filter((s) => band(s.level) === lvl)
      const cnt = [0, 0, 0, 0]
      for (const c of cons) cnt[Math.min(sm.get(c.id) || 0, 3)]++
      const target = currentTarget(cons.map((c) => sm.get(c.id) || 0))
      let est = ''
      if (target) {
        const reached = cons.filter((c) => (sm.get(c.id) || 0) >= target).length
        const missing = Math.ceil(cons.length * COVERAGE) - reached
        // ile nowych wystapien (liczonych do celu) dawala dotad jedna opowiesc; stare, pisane bez puli, zanizaja
        const gained = cons.reduce((n, c) => n + Math.min(target, sm.get(c.id) || 0), 0)
        const avg = Math.max(PLAN[lvl].min, gained / Math.max(1, all.length))
        est = ` (ma go ${Math.round((reached / cons.length) * 100)}% slow, potrzeba ${COVERAGE * 100}%), brakuje ~${Math.ceil(missing / avg)} opowiesci (po ${avg.toFixed(1)} nowych slow)`
      } else est = ' (spelniony)'
      console.log(`${l} ${lvl}: opowiesci ${all.length}, slow ${cons.length}, score 0: ${cnt[0]}, 1: ${cnt[1]}, 2: ${cnt[2]}, >=3: ${cnt[3]}, cel ${target || MAX_TARGET}${est}`)
    }
  }
}

function cmdScan(lang) {
  const track = loadTrack(lang)
  const course = loadCourse(lang)
  const dir = path.join(CONTENT_DIR, COURSES[lang])
  const inCourse = new Set(course.stories.map((s) => s.id))
  let added = 0, removed = 0
  for (const entry of course.stories) {
    if (track.stories[entry.id]) continue
    const data = JSON.parse(fs.readFileSync(path.join(dir, entry.file), 'utf8'))
    const story = { id: entry.id, title: data.title, lang: data.lang, level: data.level, sentences: data.sentences.map((s) => [s.text, s.translation]), glossary: Object.fromEntries(Object.entries(data.glossary || {}).map(([k, v]) => [k, v.t])) }
    const wl = detect(story, conceptsFor(lang, band(data.level)), lang)
    track.stories[entry.id] = { level: data.level, words: wl }
    added++
    console.log(`[DODANO] ${entry.id}: ${wl.length} slow`)
  }
  for (const id of Object.keys(track.stories)) {
    if (!inCourse.has(id)) { delete track.stories[id]; removed++; console.log(`[USUNIETO] ${id}`) }
  }
  saveTrack(lang, track)
  console.log(`${lang}: dodano ${added}, usunieto ${removed}, razem ${Object.keys(track.stories).length}`)
}

function cmdList() {
  const tracks = {}
  for (const l of Object.keys(COURSES)) tracks[l] = loadTrack(l)
  const esc = (v) => {
    v = String(v)
    return /[";]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
  }
  const rows = [['id', 'poziom', 'pl', 'en', 'ile_en', 'es', 'ile_es', 'fr', 'ile_fr'].map(esc).join(';')]
  for (const lvl of Object.keys(PLAN)) {
    for (const c of loadConcepts().filter((x) => band(x.level) === lvl)) {
      const r = [c.id, lvl, c.pl]
      for (const l of ['en', 'es', 'fr']) {
        const has = c[l] && c[l] !== '-'
        r.push(has ? c[l] : '', has ? String(scores(tracks[l], lvl).get(c.id) || 0) : '')
      }
      rows.push(r.map(esc).join(';'))
    }
  }
  fs.mkdirSync(TRACK_DIR, { recursive: true })
  fs.writeFileSync(path.join(TRACK_DIR, 'lista.csv'), '\ufeff' + rows.join('\r\n') + '\n', 'utf8')
  console.log(`lista.csv: ${rows.length - 1} wierszy`)
}

function cmdCheck() {
  let errs = 0
  const allIds = new Set(loadConcepts().map((c) => c.id))
  for (const lang of Object.keys(COURSES)) {
    const track = loadTrack(lang)
    const course = loadCourse(lang)
    const entries = new Map(course.stories.map((s) => [s.id, s]))
    for (const [id, s] of Object.entries(track.stories)) {
      const entry = entries.get(id)
      if (!entry) { console.log(`[BLAD] ${lang}: ${id} w liscie, brak w kursie`); errs++; continue }
      const f = path.join(CONTENT_DIR, COURSES[lang], entry.file)
      if (fs.existsSync(f)) {
        const data = JSON.parse(fs.readFileSync(f, 'utf8'))
        if (data.level && s.level !== data.level) { console.log(`[BLAD] ${id}: level ${s.level} != ${data.level}`); errs++ }
      }
      for (const w of s.words || []) if (!allIds.has(w)) { console.log(`[BLAD] ${id}: nieznane pojecie ${w}`); errs++ }
    }
    for (const s of course.stories) if (!track.stories[s.id]) { console.log(`[BLAD] ${lang}: ${s.id} w kursie, brak w liscie`); errs++ }
  }
  if (errs) { console.log(`Bledow: ${errs}`); process.exitCode = 1 } else console.log('OK')
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  if (cmd === 'status') cmdStatus(rest[0])
  else if (cmd === 'draw' && PLAN[rest[0]]) {
    draw(rest[0], Number(rest[1]) || undefined).forEach((c) => console.log(`${c.id} ${c.pl} | ${c.en} | ${c.es} | ${c.fr}`))
  } else if (cmd === 'scan' && COURSES[rest[0]]) cmdScan(rest[0])
  else if (cmd === 'list') cmdList()
  else if (cmd === 'check') cmdCheck()
  else {
    console.log('Uzycie: node tools/story_words.js status [lang] | draw <poziom> [ile] | scan <lang> | list | check')
    process.exitCode = 1
  }
}

if (require.main === module) main()
module.exports = { COURSES, PLAN, cmdList, cmdStatus, confirmedWords, draw, levelTarget, loadConcepts, loadCourse, loadTrack, missingGlossary, problems, record }
