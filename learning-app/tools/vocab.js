/**
 * Narzedzie CLI do budowania i sprawdzania zestawow slownictwa (pojecia w wielu jezykach).
 * Zrodlo: tools/vocab/<set>.txt (tabela pojec z ID i poziomem CEFR; poziomy - tools/levels.js). Wynik: backend/src/main/resources/content/vocab/<set>.json -
 * z niego backend buduje talie dla par jezykow. Nagrania kart robi tools/tts.js (content/<kurs>/audio.json).
 *
 * Uzycie:
 *   node tools/vocab.js build <set>   - buduje <set>.json, np. build slownictwo_1; puste ID w tabeli dostaja
 *                                       kolejne wolne (<prefiks>n0001, ...) zapisywane z powrotem do tabeli
 *   node tools/vocab.js check         - sprawdza zbudowane pliki (ID, kategorie, teksty)
 */
const fs = require('fs')
const path = require('path')

const SRC_DIR = path.join(__dirname, 'vocab')
const OUT_DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content', 'vocab')

const LANGS = ['pl', 'en', 'es', 'fr']
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const SET_PREFIX = { slownictwo_1: 's1' }
const ID_RE = /^[a-z0-9]+$/

function prefixFor(set) {
  return SET_PREFIX[set] || set.replace(/[^a-zA-Z0-9]/g, '')
}

const sourceFile = (set) => path.join(SRC_DIR, `${set}.txt`)

// Kategorie i pojecia z numerami linii; pojecie dostaje kategorie z ostatniego naglowka.
function parseSource(set) {
  const file = sourceFile(set)
  if (!fs.existsSync(file)) throw new Error(`Brak pliku zrodlowego: ${file}`)
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  const categories = []
  const concepts = []
  let current = null
  lines.forEach((line, i) => {
    const raw = line.trim()
    if (!raw || raw.startsWith('//')) return
    const fields = raw.split('|').map((s) => s.trim())
    if (raw.startsWith('#')) {
      current = { line: i + 1, id: fields[0].slice(1), names: { pl: fields[1] || '', en: fields[2] || '', es: fields[3] || '', fr: fields[4] || '' }, level: fields[5] || '' }
      categories.push(current)
    } else {
      concepts.push({ line: i + 1, index: i, category: current, fields })
    }
  })
  return { lines, categories, concepts }
}

// Nowe ID: <prefiks>n<NNNN>, pierwsze wolne (istniejace ID nigdy sie nie zmieniaja)
function newIdFactory(set, taken) {
  const base = `${prefixFor(set)}n`
  let n = 0
  return () => {
    let id
    do {
      n++
      id = base + String(n).padStart(4, '0')
    } while (taken.has(id))
    taken.add(id)
    return id
  }
}

function build(set) {
  const errors = []
  const err = (line, msg) => errors.push(`[BLAD] linia ${line}: ${msg}`)
  const { lines, categories, concepts } = parseSource(set)

  const taken = new Set(concepts.map((c) => c.fields[0]).filter(Boolean))
  const nextId = newIdFactory(set, taken)
  const seen = new Map()
  const assigned = []
  const outConcepts = []
  for (const c of concepts) {
    if (c.fields.length !== 6) {
      err(c.line, `oczekiwano 6 pol (ID|PL|EN|ES|FR|POZIOM), jest ${c.fields.length}`)
      continue
    }
    if (!c.category) {
      err(c.line, 'pojecie przed pierwsza kategoria')
      continue
    }
    let [id, pl, en, es, fr, level] = c.fields
    if (!id) {
      id = nextId()
      assigned.push({ c, id })
    } else if (!ID_RE.test(id)) {
      err(c.line, `zle ID "${id}" (male litery i cyfry)`)
      continue
    }
    if (seen.has(id)) err(c.line, `duplikat ID pojecia ${id} (pierwszy raz linia ${seen.get(id)})`)
    seen.set(id, c.line)
    if (!pl) err(c.line, 'puste pole pl')
    if (!en) err(c.line, 'puste pole en')
    const text = { pl, en }
    if (es && es !== '-') text.es = es
    if (fr && fr !== '-') text.fr = fr
    if (!LEVELS.includes(level)) err(c.line, `poziom "${level}" - oczekiwano ${LEVELS.join('/')} (node tools/levels.js fill)`)
    outConcepts.push({ id, category: c.category.id, level, text })
  }

  for (const cat of categories) {
    if (!LEVELS.includes(cat.level)) err(cat.line, `kategoria #${cat.id}: poziom domowy "${cat.level}" - oczekiwano ${LEVELS.join('/')}`)
  }

  if (errors.length > 0) {
    errors.forEach((e) => console.log(e))
    console.log(`Problemow: ${errors.length} - plik nie zostal zapisany`)
    process.exitCode = 1
    return
  }

  // nadane ID zapisane w tabeli - kolejny build da te same
  if (assigned.length) {
    for (const { c, id } of assigned) lines[c.index] = lines[c.index].replace(/^(\s*)\|/, `$1${id}|`)
    fs.writeFileSync(sourceFile(set), lines.join('\n'), 'utf8')
    console.log(`Nadane ID (zapisane w tools/vocab/${set}.txt): ${assigned.map((a) => a.id).join(', ')}`)
  }

  const out = {
    id: set,
    languages: LANGS,
    categories: categories.map((c) => ({ id: c.id, names: c.names, level: c.level })),
    concepts: outConcepts,
  }
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const outFile = path.join(OUT_DIR, `${set}.json`)
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n')
  const count = (lang) => outConcepts.filter((c) => c.text[lang]).length
  const perLevel = LEVELS.map((l) => `${l} ${outConcepts.filter((c) => c.level === l).length}`).join(', ')
  console.log(`[${set}] kategorie: ${out.categories.length} | pojecia: ${outConcepts.length}`
    + ` | ${LANGS.map((l) => `${l} ${count(l)}`).join(', ')} | poziomy: ${perLevel} -> ${path.relative(process.cwd(), outFile)}`)
}

function check() {
  let issues = 0
  const files = fs.existsSync(OUT_DIR) ? fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.json')).sort() : []
  for (const f of files) {
    let data
    try {
      data = JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8'))
    } catch (e) {
      console.log(`[BLAD JSON] ${f}: ${e.message}`)
      issues++
      continue
    }
    const categoryIds = new Set((data.categories || []).map((c) => c.id))
    const ids = new Set()
    for (const c of data.concepts || []) {
      if (ids.has(c.id)) {
        console.log(`[DUP ID] ${f}: ${c.id}`)
        issues++
      }
      ids.add(c.id)
      if (!c.text?.pl || !c.text?.en) {
        console.log(`[BRAK PL/EN] ${f}: ${c.id}`)
        issues++
      }
      if (!categoryIds.has(c.category)) {
        console.log(`[BRAK KATEGORII] ${f}: ${c.id} -> ${c.category}`)
        issues++
      }
    }
    console.log(`${f}: ${(data.concepts || []).length} pojec`)
  }
  console.log(issues === 0 ? 'OK - brak problemow' : `Problemow: ${issues}`)
  process.exitCode = issues === 0 ? 0 : 1
}

function main() {
  const [cmd, arg] = process.argv.slice(2)
  if (cmd === 'build' && arg) build(arg)
  else if (cmd === 'check') check()
  else {
    console.log('Uzycie: node tools/vocab.js <build <set>|check>   (np. build slownictwo_1)')
    process.exitCode = 1
  }
}

main()
