#!/usr/bin/env node
/**
 * Czasowniki z odmiana (tryb "Czasowniki"): od tabeli slownictwa do content/verbs (zbuduj.js).
 * Dane zrodlowe w tools/verbs/: formy.json (formy proste EN/ES/FR), polski.json (polska odmiana i cechy),
 * przyklady.json (zdania), slowniczek.json (dymki). Skladanie czasow: verbs/morph.js. Zlecenia: delegate (polecenia w verbs/polecenia/).
 *
 *   node tools/verbs.js forms      - formy proste: UniMorph (data/zrodla/unimorph), braki zlecane dwa razy i porownywane
 *   node tools/verbs.js polish     - polska odmiana: kazde pojecie zlecane dwa razy, zapis tylko zgodnych odpowiedzi
 *   node tools/verbs.js examples [poziom] - zdania z przykladami dla kazdego czasu, sprawdzone z tabela form
 *   node tools/verbs.js review [poziom] - korekta jezykowa zdan (kazdy czasownik raz, spis w korekta.json)
 *   node tools/verbs.js spelling - usuwa zdania z nieistniejacymi slowami (pisownia.json); potem examples i review
 *   node tools/verbs.js glossary - tlumaczenia slow ze zdan przykladowych (dymki)
 *   node tools/verbs.js stories  - ktore slowa opowiesci sa czasownikami (pole verb w slowniczkach opowiesci)
 *                                  (stories lokalnie - bez zlecania, program dobiera po formie i tlumaczeniu z dymka)
 *   node tools/verbs.js build      - content/verbs: lista, czasy, plik na czasownik
 *   node tools/verbs.js check      - komplet odmian, dymkow i nagran (nagrania: node tools/tts.js verbs)
 *   (--rownolegle N - ile zlecen naraz, domyslnie 8; --myslenie minimal|low|medium|high - domyslnie low)
 * Przerwane polecenie mozna uruchomic ponownie: zapisane wyniki zostaja, zlecane sa tylko braki.
 */
const fs = require('fs')
const path = require('path')
const { ROOT, createSender, parseAnswer } = require('./delegate')
const { loadVerbs } = require('./verbs/lista')
const M = require('./verbs/morph')
const { conjugate } = require('./verbs/formyczasow')
const { build, check } = require('./verbs/zbuduj')
const { annotate, applyToStories, formIndex, guess, loadStories, lookup, storyGlossary } = require('./verbs/opowiesci')
const { checkSpelling } = require('./verbs/pisownia')
const { reviewExamples, writeExamples, writeGlossary } = require('./verbs/przyklady')

const DIR = path.join(__dirname, 'verbs')
const UNIMORPH = path.join(ROOT, 'data', 'zrodla', 'unimorph')
const ROUNDS = 4 // ile razy zlecac pojecie, zanim dwie odpowiedzi beda zgodne
const { send, options, summary } = createSender({ workDir: 'tmp/zlecenia/czasowniki', prompts: path.join(DIR, 'polecenia'), reasoning: 'low', temperature: 0.3 }) // poziom wg wlasciciela; przy temperaturze 1 model wtraca obce znaki i nieistniejace formy

const file = (name) => path.join(DIR, `${name}.json`)
const load = (name) => (fs.existsSync(file(name)) ? JSON.parse(fs.readFileSync(file(name), 'utf8')) : {})
/** Zapis: jeden wpis w linii (czytelny diff), klucze po kolei. */
function save(name, data) {
  const lines = Object.keys(data).sort().map((k) => ` ${JSON.stringify(k)}: ${JSON.stringify(data[k])}`)
  fs.writeFileSync(file(name), `{\n${lines.join(',\n')}\n}\n`, 'utf8')
}
const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

// ---------- formy proste EN/ES/FR ----------

const PERSON_TAGS = ['1;SG', '2;SG', '3;SG', '1;PL', '2;PL', '3;PL']
const COLUMNS = {
  es: { prs: 'V;IND;PRS;#', ipf: 'V;IND;PST;IPFV;#', pfv: 'V;IND;PST;PFV;#', fut: 'V;IND;FUT;#', cond: 'V;COND;#', sbj: 'V;SBJV;PRS;#', sbj2: 'V;SBJV;PST;LGSPEC1;#', ger: 'V;V.CVB;PRS', pp: 'V;V.PTCP;PST;MASC;SG' },
  fr: { prs: 'V;IND;PRS;#', ipf: 'V;IND;PST;#;IPFV', ps: 'V;IND;PST;#;PFV', fut: 'V;IND;FUT;#', cond: 'V;COND;#', sbj: 'V;SBJV;PRS;#', pp: 'V.PTCP;PST' },
  en: { prs3: 'V;PRS;3;SG', pst: 'V;PST', pp: 'V;V.PTCP;PST', ing: 'V;V.PTCP;PRS' },
}
const UNIMORPH_FILES = { en: 'eng', es: 'spa', fr: 'fra' }

/** Formy z UniMorph dla podanych bezokolicznikow; wpis tylko z kompletem form. */
function fromUnimorph(lang, heads) {
  const source = path.join(UNIMORPH, UNIMORPH_FILES[lang])
  if (!fs.existsSync(source)) throw new Error(`Brak ${source} - pobierz z https://github.com/unimorph/${UNIMORPH_FILES[lang]}`)
  const wanted = new Set(heads)
  const raw = new Map()
  for (const line of fs.readFileSync(source, 'utf8').split('\n')) {
    const [lemma, form, tag] = line.split('\t')
    if (!tag || !wanted.has(lemma) || !tag.startsWith('V')) continue
    if (!raw.has(lemma)) raw.set(lemma, new Map())
    const tags = raw.get(lemma)
    if (!tags.has(tag.trim())) tags.set(tag.trim(), form) // pierwsza forma jest podstawowa ("haces" przed "hacés")
  }
  const found = {}
  for (const [lemma, tags] of raw) {
    const entry = {}
    for (const [column, pattern] of Object.entries(COLUMNS[lang])) {
      entry[column] = pattern.includes('#')
        ? PERSON_TAGS.map((p) => tags.get(pattern.replace('#', p)) ?? tags.get(`${pattern.replace('#', p)};INFM`))
        : tags.get(pattern)
    }
    if (Object.values(entry).flat().every(Boolean)) found[lemma] = entry
  }
  return found
}

/** Bledy ksztaltu tabeli form (koncowki, ktore musza sie zgadzac przy kazdym czasowniku). */
function tableProblems(lang, head, t) {
  const bad = []
  for (const [column, pattern] of Object.entries(COLUMNS[lang])) {
    const value = t?.[column]
    const ok = pattern.includes('#') ? Array.isArray(value) && value.length === 6 && value.every((f) => /^\p{L}+$/u.test(f || '')) : /^\p{L}+$/u.test(value || '')
    if (!ok) bad.push(`${head}: ${column}`)
  }
  if (bad.length) return bad
  const ends = (column, endings) => endings.forEach((e, i) => { if (!e.test(t[column][i])) bad.push(`${head}: ${column} "${t[column][i]}"`) })
  if (lang === 'en') {
    if (!/s$/.test(t.prs3)) bad.push(`${head}: prs3 "${t.prs3}"`)
    if (!/ing$/.test(t.ing)) bad.push(`${head}: ing "${t.ing}"`)
  } else if (lang === 'es') {
    ends('fut', [/é$/, /ás$/, /á$/, /emos$/, /éis$/, /án$/])
    ends('cond', [/ía$/, /ías$/, /ía$/, /íamos$/, /íais$/, /ían$/])
    ends('ipf', [/a$/, /as$/, /a$/, /amos$/, /ais$/, /an$/])
    ends('sbj2', [/ra$/, /ras$/, /ra$/, /ramos$/, /rais$/, /ran$/])
    ends('prs', [/(o|oy|é)$/, /s$/, /./, /mos$/, /s$/, /n$/])
    if (!/(ando|endo)$/.test(t.ger)) bad.push(`${head}: ger "${t.ger}"`)
  } else {
    ends('fut', [/rai$/, /ras$/, /ra$/, /rons$/, /rez$/, /ront$/])
    ends('cond', [/rais$/, /rais$/, /rait$/, /rions$/, /riez$/, /raient$/])
    ends('ipf', [/ais$/, /ais$/, /ait$/, /ions$/, /iez$/, /aient$/])
    ends('ps', [/(ai|s)$/, /s$/, /[ait]$|nt$/, /mes$/, /tes$/, /rent$/])
    ends('sbj', [/[es]$/, /s$/, /[et]$/, /ons$/, /ez$/, /ent$/])
  }
  return bad
}

/**
 * Zleca te same pozycje niezaleznie, az dwie odpowiedzi beda identyczne (po normalize). Zwraca przyjete wyniki.
 * kind - polecenie, size - pozycji w zleceniu, task(partia) -> tekst zlecenia, key(pozycja), problems(pozycja, wynik) -> [].
 * first(pozycja) - wczesniejsza pojedyncza odpowiedz, ktorej brakuje potwierdzenia.
 */
function agreed(kind, items, { size, task, key, problems, normalize = JSON.stringify, onAccept, first = () => null }) {
  const answers = new Map(items.map((it) => [key(it), first(it) ? [normalize(first(it))] : []]))
  let open = items
  for (let round = 1; round <= ROUNDS && open.length; round++) {
    const copies = round === 1 ? 2 : 1
    const jobs = []
    for (let copy = 0; copy < copies; copy++) {
      // w drugiej kopii inny podzial na partie - ta sama pomylka w obu jest mniej prawdopodobna
      const order = copy ? [...open].reverse() : open
      chunks(order, size).forEach((part, i) => jobs.push({ name: `${kind}_r${round}${'ab'[copy]}_${i}`, task: task(part), part }))
    }
    console.log(`${kind}, runda ${round}: pozycji ${open.length}, zlecen ${jobs.length}`)
    for (const wave of chunks(jobs, 48)) {
      const texts = send(kind, wave.map(({ name, task: t }) => ({ name, task: t })))
      for (const job of wave) {
        const data = parseAnswer(texts.get(job.name) || '') || {}
        for (const item of job.part) {
          const value = data[key(item)]
          if (value === undefined) continue
          const bad = problems(item, value)
          if (bad.length) { if (round > 1) console.log(`  [zle] ${bad.slice(0, 2).join('; ')}`); continue }
          const list = answers.get(key(item))
          const text = normalize(value)
          if (list.includes(text)) onAccept(item, value)
          else list.push(text)
        }
      }
      onAccept()
    }
    open = open.filter((it) => !onAccept.accepted.has(key(it)))
  }
  if (open.length) console.log(`  bez dwoch zgodnych odpowiedzi: ${open.length} (${open.slice(0, 10).map(key).join(', ')})`)
}

/** Odbiornik wynikow: zbiera zgodne i zapisuje plik po kazdej fali (wywolanie bez argumentow). */
function acceptor(put, key, flush) {
  const accept = (item, value) => {
    if (item === undefined) { flush(); return }
    accept.accepted.add(key(item))
    put(item, value)
  }
  accept.accepted = new Set()
  return accept
}

function cmdForms() {
  const { verbs, errors } = loadVerbs()
  errors.forEach((e) => console.log(`[UWAGA] ${e}`))
  const forms = { en: {}, es: {}, fr: {}, ...load('formy') }
  for (const lang of ['en', 'es', 'fr']) {
    const heads = [...new Set(verbs.map((v) => v[lang]?.head).filter(Boolean))]
    const missing = () => heads.filter((h) => !forms[lang][h] && !(lang === 'en' && M.EN_IRREGULAR[h]))
    const found = fromUnimorph(lang, missing())
    for (const [head, t] of Object.entries(found)) {
      const bad = tableProblems(lang, head, t)
      if (bad.length) console.log(`  [UniMorph odrzucone] ${lang} ${bad.slice(0, 3).join('; ')}`)
      else forms[lang][head] = t
    }
    console.log(`${lang}: bezokolicznikow ${heads.length}, z UniMorph ${Object.keys(found).length}, brakuje ${missing().length}`)
    save('formy', forms)
    const order = Object.keys(COLUMNS[lang])
    agreed('formy', missing(), {
      size: lang === 'en' ? 25 : 5,
      key: (h) => h,
      task: (part) => JSON.stringify({ lang, verbs: part }),
      problems: (h, t) => tableProblems(lang, h, t),
      normalize: (t) => JSON.stringify(order.map((c) => t[c])),
      onAccept: acceptor((h, t) => { forms[lang][h] = Object.fromEntries(order.map((c) => [c, t[c]])) }, (h) => h, () => save('formy', forms)),
    })
  }
}

// ---------- polska odmiana ----------

const PL_PRES = [/[ęm]$/, /sz$|^jesteś$/, /./, /my$/, /cie$/, /[ąą]$/]

function aspectProblems(id, name, a) {
  if (a === null) return []
  const word = (f) => /^\p{L}+$/u.test(f || '')
  if (!a || /[()]/.test(a.inf) || !word(a.head) || !a.inf?.split(' ').includes(a.head)) return [`${id} ${name}: inf/head`]
  if (!Array.isArray(a.pres) || a.pres.length !== 6 || !a.pres.every(word)) return [`${id} ${name}: pres`]
  const bad = a.pres.filter((f, i) => !PL_PRES[i].test(f)).map((f) => `${id} ${name}: pres "${f}"`)
  // zwiazki miedzy osobami: robi-sz/-/-my/-cie, robię -> robią, gram -> grają (wylapuja "kłamacie", "oszukiwam")
  if (!/^być$/.test(a.head)) {
    const [ja1, , stem, , , oni3] = a.pres
    const expected = [null, `${stem}sz`, stem, `${stem}my`, `${stem}cie`]
    expected.forEach((f, i) => { if (f && a.pres[i] !== f) bad.push(`${id} ${name}: pres "${a.pres[i]}" zamiast "${f}"`) })
    const plural = /ę$/.test(ja1) ? [`${ja1.slice(0, -1)}ą`] : ja1 === `${stem}m` ? [`${stem}ją`, `${stem}dzą`] : []
    if (!plural.includes(oni3)) bad.push(`${id} ${name}: pres "${ja1}" i "${oni3}"`)
  }
  const { ja, on, ona, oni } = a.past || {}
  if (ja && on && ja.slice(0, -2) !== on && ja.slice(0, -2) !== on.replace(/ó(?=[^ó]*$)/, 'o')) bad.push(`${id} ${name}: past ${ja}/${on}`)
  if (![ja, on, ona, oni].every(word) || !/łem$/.test(ja) || !/ł$/.test(on) || !/ła$/.test(ona) || !/li$/.test(oni)) bad.push(`${id} ${name}: past ${ja}/${on}/${ona}/${oni}`)
  return bad
}

function polishProblems(verb, v) {
  if (!v || (!v.nd && !v.dk) || !M.PERSONS[v.persons]) return [`${verb.id}: niepelna odpowiedz`]
  return [...aspectProblems(verb.id, 'nd', v.nd ?? null), ...aspectProblems(verb.id, 'dk', v.dk ?? null)]
}

const aspect = (a) => (a ? { inf: a.inf, head: a.head, pres: a.pres, past: { ja: a.past.ja, on: a.past.on, ona: a.past.ona, oni: a.past.oni } } : null)

function cmdPolish() {
  const polish = load('polski')
  const verbs = loadVerbs().verbs.filter((v) => !polish[v.id] || polish[v.id].raz || polishProblems(v, polish[v.id]).length)
  agreed('polski', verbs, {
    size: 8,
    key: (v) => v.id,
    first: (v) => (polish[v.id]?.raz ? polish[v.id] : null), // "raz": forma z jednej odpowiedzi, czeka na potwierdzenie
    task: (part) => JSON.stringify(part.map((v) => ({ id: v.id, pl: v.pl, en: v.hint, es: v.es?.full, fr: v.fr?.full }))),
    problems: polishProblems,
    // zgodne musza byc formy; cechy (stative, persons, etre) bierze sie z drugiej zgodnej odpowiedzi
    normalize: (v) => JSON.stringify([aspect(v.nd), aspect(v.dk)]),
    onAccept: acceptor((verb, v) => {
      polish[verb.id] = { nd: aspect(v.nd), dk: aspect(v.dk), stative: Boolean(v.stative), persons: v.persons, etre: Boolean(v.etre) }
    }, (v) => v.id, () => save('polski', polish)),
  })
}

// ---------- przyklady i slowniczek ----------

/** Czasowniki z kompletna odmiana: [{ verb, forms, traits }]. */
function conjugated(level) {
  const forms = load('formy')
  const polish = load('polski')
  return loadVerbs().verbs.filter((v) => !level || v.level === level)
    .map((verb) => ({ verb, forms: conjugate(verb, forms, polish), traits: polish[verb.id] }))
    .filter((it) => it.forms)
}

function cmdExamples(level) {
  const examples = load('przyklady')
  writeExamples(conjugated(level), examples, send, () => save('przyklady', examples))
}

function cmdReview(level) {
  const examples = load('przyklady')
  const checked = load('korekta')
  reviewExamples(conjugated(level), examples, checked, send, () => { save('przyklady', examples); save('korekta', checked) })
}

/** Zdania z nieistniejacymi slowami sa usuwane; potem uruchomic examples i review (uzupelnia i sprawdza tylko braki). */
function cmdSpelling() {
  const examples = load('przyklady')
  const judged = load('pisownia')
  const checked = load('korekta')
  const removed = checkSpelling(conjugated(), examples, judged, send)
  removed.forEach(({ id }) => delete checked[id])
  save('pisownia', judged)
  save('korekta', checked)
  save('przyklady', examples)
  removed.forEach(({ id, slot, bad }) => console.log(`  ${id} ${slot} ${bad.join('; ')}`))
  console.log(`usunietych zdan z bledna pisownia: ${removed.length}`)
}

function cmdGlossary() {
  const glossary = load('slowniczek')
  writeGlossary(load('przyklady'), glossary, send, () => save('slowniczek', glossary))
}

/** "lokalnie": bez zlecania - opowiesciom bez odpowiedzi czasowniki dobiera program (guess), do czasu odpowiedzi delegate. */
function cmdStories(mode) {
  const saved = load('opowiesci')
  const { verbs } = loadVerbs()
  if (mode !== 'lokalnie') annotate(verbs, load('formy'), saved, send, () => save('opowiesci', saved))
  const open = loadStories().filter((s) => !saved[s.id])
  const guessed = guess(verbs, load('formy'), conjugated(), open)
  console.log(`opowiesci opisane przez program, bez odpowiedzi delegate: ${open.length}; zmienionych plikow: ${applyToStories({ ...guessed, ...saved })}`)
}

function cmdBuild() {
  const { verbs } = loadVerbs()
  const index = Object.fromEntries(['en', 'es', 'fr'].map((l) => [l, formIndex(verbs, l, load('formy'))]))
  const r = build(conjugated(), load('przyklady'), { glossary: load('slowniczek'), fallback: storyGlossary(), verbsOf: (lang, word) => lookup(index[lang], lang, word) })
  console.log(`content/verbs: czasownikow ${r.count}, bez kompletu przykladow ${r.gaps}`)
}

function cmdCheck() {
  if (!check()) process.exitCode = 1
}

module.exports = { aspect, conjugated, polishProblems, load, loadVerbs, save }

function main() {
  const args = process.argv.slice(2)
  const p = args.indexOf('--rownolegle')
  if (p >= 0) options.parallel = Number(args.splice(p, 2)[1]) || options.parallel
  const r = args.indexOf('--myslenie')
  if (r >= 0) options.reasoning = args.splice(r, 2)[1] || options.reasoning
  const commands = { forms: cmdForms, polish: cmdPolish, examples: cmdExamples, review: cmdReview, spelling: cmdSpelling, glossary: cmdGlossary, stories: cmdStories, build: cmdBuild, check: cmdCheck }
  const started = Date.now()
  if (!commands[args[0]]) {
    console.log(`Uzycie: node tools/verbs.js ${Object.keys(commands).join(' | ')} [--rownolegle N] [--myslenie minimal|low|medium|high]`)
    process.exitCode = 1
    return
  }
  commands[args[0]](...args.slice(1))
  if (['forms', 'polish', 'examples', 'review', 'spelling', 'glossary', 'stories'].includes(args[0])) console.log(`${summary()}, czas ${Math.round((Date.now() - started) / 60000)} min`)
}

if (require.main === module) main()
