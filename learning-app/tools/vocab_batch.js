/**
 * Uzupelnianie tabeli pojec slowami z list CEFR-J partiami (zlecenie C, docs/narzedzia/zlecenia.md).
 *
 * Uzycie:
 *   node tools/vocab_batch.js export <set> <poziom> <katalog> [rozmiar]  - hasla poziomu, ktorych nie ma w tabeli,
 *       w plikach <katalog>/<poziom>_NN.txt (wiersze: haslo|czesci mowy); najpierw slowa z list podstawowych
 *       (Core Inventory, Threshold), potem reszta
 *   node tools/vocab_batch.js import <set> <plik>... [--max N] [--write]  - wiersze PL|EN|ES|FR|POZIOM|KATEGORIA dopisuje
 *       (z pustym ID) na koncu kategorii; bez --write tylko raport. Pomija wiersze identyczne w calosci (wszystkie jezyki) z wierszem tabeli, a przy zlym formacie wypisuje bledy i nic nie zapisuje. Wiersze "-|haslo" = pominiete przez wykonawce.
 *       Slowa ponad LEVEL_SIZE w poziomie B1/B2 dostaja podpoziom (B1.1, B2.1, B2.2).
 * Potem: node tools/vocab.js build <set> && node tools/vocab.js check && node tools/levels.js check <set> && node tools/course.js check
 */
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const VOCAB_DIR = path.join(__dirname, 'vocab')
const CEFRJ = path.join(__dirname, '..', '..', 'data', 'zrodla', 'cefrj', 'cefrj-vocabulary-profile-1.5.csv')
const LEVELS = ['A1', 'A2', 'B1', 'B2']
const LEVEL_SIZE = 1000 // tyle slow ma poziom, zanim nadwyzka trafi do podpoziomu
const OVERFLOW = { B1: ['B1', 'B1.1'], B2: ['B2', 'B2.1', 'B2.2'] }
// formy gramatyczne, nie slowa do nauki na fiszkach
const SKIP_POS = ['be-verb', 'do-verb', 'have-verb', 'modal auxiliary']
const ARTICLES = { es: /^(el|la|los|las) /i, fr: /^(le |la |les |l’)/i }

const tableFile = (set) => path.join(VOCAB_DIR, `${set}.txt`)
const readLines = (file) => fs.readFileSync(file, 'utf8').split(/\r?\n/)

/** Warianty tekstu do porownan: czesci po przecinku / ukosniku, bez nawiasow i bez rodzajnika albo "to ". */
function variants(text) {
  return text.toLowerCase().replace(/'/g, '’').replace(/\([^)]*\)/g, ' ').split(/[,/;]/)
    .map((p) => p.replace(/\s+/g, ' ').trim().replace(/^(to|a|an|the|el|la|los|las|le|les) /, '').replace(/^l’/, ''))
    .filter(Boolean)
}

function readTable(set) {
  const lines = readLines(tableFile(set))
  const concepts = []
  const categoryEnd = new Map() // NN -> indeks linii po ostatnim pojeciu kategorii
  let current = null
  lines.forEach((line, i) => {
    const raw = line.trim()
    if (!raw || raw.startsWith('//')) return
    if (raw.startsWith('#')) current = raw.slice(1, raw.indexOf('|'))
    else {
      const [id, pl, en, es, fr, level] = raw.split('|').map((s) => s.trim())
      concepts.push({ id, pl, en, es, fr, level })
    }
    categoryEnd.set(current, i + 1)
  })
  return { lines, concepts, categoryEnd }
}

function cmdExport(set, level, dir, size = 100) {
  const known = new Set(readTable(set).concepts.flatMap((c) => variants(c.en)))
  const words = new Map()
  const [, ...rows] = readLines(CEFRJ).filter(Boolean)
  for (const row of rows) {
    const [headword, pos, cefr, core1, core2, threshold] = row.split(',')
    if (!LEVELS.includes(cefr) || SKIP_POS.includes(pos)) continue
    const w = words.get(headword) || { headword, pos: [], level: cefr, basic: false }
    if (LEVELS.indexOf(cefr) < LEVELS.indexOf(w.level)) w.level = cefr
    w.pos.push(pos)
    w.basic = w.basic || Boolean(core1 || core2 || threshold)
    words.set(headword, w)
  }
  const missing = [...words.values()].filter((w) => w.level === level && !variants(w.headword).some((v) => known.has(v)))
  // najpierw listy podstawowe, w grupie kolejnosc stala, ale wymieszana (nadwyzka trafia do podpoziomu B1.1, B2.1...,
  // wiec alfabet dzielilby slowa wedlug pierwszej litery)
  const mix = (w) => crypto.createHash('md5').update(w.headword).digest('hex')
  missing.sort((a, b) => Number(b.basic) - Number(a.basic) || mix(a).localeCompare(mix(b)))
  fs.mkdirSync(dir, { recursive: true })
  let files = 0
  for (let i = 0; i < missing.length; i += Number(size)) {
    const name = path.join(dir, `${level}_${String(++files).padStart(2, '0')}.txt`)
    fs.writeFileSync(name, missing.slice(i, i + Number(size)).map((w) => `${w.headword}|${w.pos.join(', ')}`).join('\n') + '\n', 'utf8')
  }
  console.log(`${level}: brakuje ${missing.length} (z list podstawowych ${missing.filter((w) => w.basic).length}), plikow ${files} w ${dir}`)
}

function parseRows(files, categories) {
  const rows = []
  const errors = []
  const skipped = []
  for (const file of files) {
    readLines(file).forEach((line, i) => {
      const raw = line.trim()
      if (!raw || raw.startsWith('```')) return
      const f = raw.split('|').map((s) => s.trim())
      if (f[0] === '-') return skipped.push(f[1])
      const err = (msg) => errors.push(`${path.basename(file)}:${i + 1}: ${msg}: ${raw}`)
      if (f.length !== 6) return err(`pol ${f.length}, ma byc 6`)
      const [pl, en, es, fr, level, category] = f
      if (!pl || !en || !es || !fr) return err('puste pole')
      if (!LEVELS.includes(level)) return err('zly poziom')
      if (!categories.has(category)) return err('zla kategoria')
      // rzeczownik musi miec rodzajnik w obu jezykach albo w zadnym
      if (es !== '-' && fr !== '-' && ARTICLES.es.test(es) !== ARTICLES.fr.test(fr.replace(/'/g, '’'))) err('[uwaga] rodzajnik tylko w jednym jezyku')
      rows.push({ pl, en, es, fr: fr.replace(/'/g, '’'), level, category })
    })
  }
  return { rows, errors, skipped }
}

/** Doprecyzowanie w nawiasie: dwa rozne = rozne znaczenia (luk (bron) / luk (w budowli)). */
const note = (text) => text.match(/\(([^)]*)\)/)?.[1] ?? ''

const same = (a, b) => a.toLowerCase().replace(/'/g, '’') === b.toLowerCase().replace(/'/g, '’')

/** Pelny poziom (LEVEL_SIZE slow) - nastepny podpoziom; ostatni bierze reszte. */
function placeLevel(level, count) {
  const chain = OVERFLOW[level] ?? [level]
  const target = chain.find((l) => (count[l] ?? 0) < LEVEL_SIZE) ?? chain.at(-1)
  count[target] = (count[target] ?? 0) + 1
  return target
}

function cmdImport(set, args) {
  const write = args.includes('--write')
  const maxAt = args.indexOf('--max')
  const max = maxAt >= 0 ? Number(args[maxAt + 1]) : Infinity
  const files = args.filter((a, i) => !a.startsWith('--') && (maxAt < 0 || i !== maxAt + 1))
  const { lines, concepts, categoryEnd } = readTable(set)
  const { rows, errors, skipped } = parseRows(files, categoryEnd)
  errors.forEach((e) => console.log(e))
  const fatal = errors.filter((e) => !e.includes('[uwaga]')).length

  const count = {}
  concepts.forEach((c) => { count[c.level] = (count[c.level] ?? 0) + 1 })
  const known = [...concepts]
  const accepted = []
  const dup = []
  const over = []
  const unified = []
  for (const r of rows) {
    if (known.some((c) => ['pl', 'en', 'es', 'fr'].every((l) => same(c[l], r[l])))) {
      dup.push(`${r.pl}|${r.en}|${r.es}|${r.fr}`)
      continue
    }
    if (accepted.length >= max) {
      over.push(r.en)
      continue
    }
    // angielski synonim istniejacego slowa (bike / bicycle): ten sam tekst PL, wiec w kursach ES i FR to ta sama
    // karta (kurs ja pominie), a w angielskim - nowe slowo
    const twin = known.find((c) => same(c.es, r.es) && same(c.fr, r.fr) && variants(c.pl).some((v) => variants(r.pl).includes(v))
      && !(note(c.pl) && note(r.pl) && note(c.pl) !== note(r.pl)))
    if (twin && twin.pl !== r.pl) {
      unified.push(`${r.en}: ${r.pl} -> ${twin.pl}`)
      r.pl = twin.pl
    }
    r.level = placeLevel(r.level, count)
    accepted.push(r)
    known.push(r)
  }
  console.log(`Poziomy po imporcie: ${Object.entries(count).sort().map(([l, n]) => `${l} ${n}`).join(', ')}`)
  console.log(`Wierszy ${rows.length}: nowe ${accepted.length}, juz sa ${dup.length}, ponad limit ${over.length}; pominiete przez wykonawce ${skipped.length}; bledy ${fatal}`)
  if (dup.length) console.log(`Juz sa:\n  ${dup.join('\n  ')}`)
  if (unified.length) console.log(`Ujednolicony PL (synonim EN): ${unified.length}\n  ${unified.join('\n  ')}`)
  if (!write) return
  if (fatal) {
    console.log('Nie zapisano - popraw bledy')
    process.exitCode = 1
    return
  }
  // od konca pliku, zeby wczesniejsze indeksy zostaly wazne
  for (const [category, at] of [...categoryEnd].sort((a, b) => b[1] - a[1])) {
    const add = accepted.filter((r) => r.category === category).map((r) => `|${r.pl}|${r.en}|${r.es}|${r.fr}|${r.level}`)
    lines.splice(at, 0, ...add)
  }
  fs.writeFileSync(tableFile(set), lines.join('\n'), 'utf8')
  console.log(`Dopisano ${accepted.length} wierszy do tools/vocab/${set}.txt`)
}

const [cmd, set, ...args] = process.argv.slice(2)
if (cmd === 'export' && set && LEVELS.includes(args[0]) && args[1]) cmdExport(set, ...args)
else if (cmd === 'import' && set && args.length) cmdImport(set, args)
else {
  console.log('Uzycie: node tools/vocab_batch.js export <set> <poziom> <katalog> [rozmiar] | import <set> <plik>... [--max N] [--write]')
  process.exitCode = 1
}
