/**
 * Poziomy CEFR pojec zestawu slownictwa wg list CEFR-J (A1-B2) i Octanove (C1-C2), dopasowanie po tekscie EN.
 * Zrodla (poza gitem): ../data/zrodla/cefrj/ - pobranie:
 *   gh api repos/openlanguageprofiles/olp-en-cefrj/contents/<plik> -H "Accept: application/vnd.github.raw" > <plik>
 *   pliki: cefrj-vocabulary-profile-1.5.csv, octanove-vocabulary-profile-c1c2-1.0.csv
 * Licencje: CEFR-J - uzycie takze komercyjne z cytowaniem (Tono Laboratory, TUFS); Octanove - CC BY-SA 4.0.
 *
 * Uzycie:
 *   node tools/levels.js fill <set>    - pustym polom poziomu w tools/vocab/<set>.txt wpisuje poziom z list (zapis tabeli);
 *                                        pojecia spoza list wypisuje - poziom trzeba ustawic recznie
 *   node tools/levels.js check <set>   - porownanie z listami: pojecia spoza list (poziom reczny) i inne niz na liscie
 */
const fs = require('fs')
const path = require('path')

const SRC_DIR = path.join(__dirname, '..', '..', 'data', 'zrodla', 'cefrj')
const VOCAB_DIR = path.join(__dirname, 'vocab')
const { BASE_LEVELS, LEVELS, baseLevel } = require('./level-list')
const SOURCES = [
  { file: 'cefrj-vocabulary-profile-1.5.csv', name: 'CEFR-J' },
  { file: 'octanove-vocabulary-profile-c1c2-1.0.csv', name: 'Octanove' },
]

// Prosty CSV: pola bez przecinkow w cudzyslowach (tak sa zbudowane obie listy); pierwsza linia - naglowek
function readCsv(file) {
  const [head, ...lines] = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)
  const cols = head.split(',')
  return lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v])))
}

/** haslo (male litery) -> { level, source }; haslo w kilku czesciach mowy - najnizszy poziom. */
function loadIndex() {
  const index = new Map()
  for (const src of SOURCES) {
    const file = path.join(SRC_DIR, src.file)
    if (!fs.existsSync(file)) throw new Error(`Brak ${file} - pobierz listy (opis na poczatku tools/levels.js)`)
    for (const row of readCsv(file)) {
      if (!BASE_LEVELS.includes(row.CEFR)) continue
      for (const h of row.headword.split('/')) {
        const key = h.trim().toLowerCase()
        const cur = index.get(key)
        if (key && (!cur || LEVELS.indexOf(row.CEFR) < LEVELS.indexOf(cur.level))) {
          index.set(key, { level: row.CEFR, source: src.name })
        }
      }
    }
  }
  return index
}

/** Warianty tekstu EN do wyszukania: "a, b" / "a / b", bez nawiasow, bez "to "/"a "/"the " na poczatku. */
function variants(en) {
  const out = []
  for (const part of en.toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[,/;]/)) {
    const v = part.replace(/\s+/g, ' ').trim().replace(/^[.!?]+|[.!?]+$/g, '')
    if (!v) continue
    out.push(v)
    for (const pre of ['to ', 'a ', 'an ', 'the ']) if (v.startsWith(pre)) out.push(v.slice(pre.length))
  }
  return out
}

/** Poziom z list dla tekstu EN (najnizszy z pasujacych wariantow) albo null. */
function lookup(index, en) {
  const found = variants(en).map((v) => index.get(v)).filter(Boolean)
  if (!found.length) return null
  return found.reduce((a, b) => (LEVELS.indexOf(b.level) < LEVELS.indexOf(a.level) ? b : a))
}

// Wiersze pojec tabeli: ID|PL|EN|ES|FR|POZIOM (pozycja w pliku do zapisu)
function conceptRows(lines) {
  const rows = []
  lines.forEach((line, i) => {
    const raw = line.trim()
    if (!raw || raw.startsWith('//') || raw.startsWith('#')) return
    rows.push({ index: i, fields: raw.split('|').map((s) => s.trim()) })
  })
  return rows
}

function fill(set) {
  const file = path.join(VOCAB_DIR, `${set}.txt`)
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  const index = loadIndex()
  const filled = Object.fromEntries(LEVELS.map((l) => [l, 0]))
  const missing = []
  for (const row of conceptRows(lines)) {
    const f = row.fields
    if (f.length >= 6 && f[5]) continue
    const hit = lookup(index, f[2] || '')
    if (!hit) {
      missing.push(`${f[0]}|${f[1]}|${f[2]}`)
      continue
    }
    while (f.length < 6) f.push('')
    f[5] = hit.level
    lines[row.index] = f.join('|')
    filled[hit.level]++
  }
  fs.writeFileSync(file, lines.join('\n'), 'utf8')
  console.log(`Wpisane poziomy: ${Object.entries(filled).map(([l, n]) => `${l} ${n}`).join(', ')}`)
  console.log(`Bez poziomu (spoza list - ustaw recznie): ${missing.length}`)
  missing.forEach((m) => console.log(`  ${m}`))
}

function check(set) {
  const lines = fs.readFileSync(path.join(VOCAB_DIR, `${set}.txt`), 'utf8').split(/\r?\n/)
  const index = loadIndex()
  const count = Object.fromEntries(LEVELS.map((l) => [l, 0]))
  let manual = 0
  const differ = []
  let empty = 0
  for (const { fields: f } of conceptRows(lines)) {
    const level = f[5]
    if (!LEVELS.includes(level)) {
      empty++
      continue
    }
    count[level]++
    const hit = lookup(index, f[2] || '')
    if (!hit) manual++
    else if (hit.level !== baseLevel(level)) differ.push(`${f[0]} ${f[2]}: tabela ${level}, ${hit.source} ${hit.level}`)
  }
  console.log(`Poziomy: ${Object.entries(count).map(([l, n]) => `${l} ${n}`).join(', ')}`)
  console.log(`Spoza list (poziom ustawiony recznie): ${manual} | inny niz na liscie: ${differ.length} | bez poziomu: ${empty}`)
  differ.forEach((d) => console.log(`  ${d}`))
  process.exitCode = empty > 0 ? 1 : 0
}

function main() {
  const [cmd, set] = process.argv.slice(2)
  try {
    if (cmd === 'fill' && set) fill(set)
    else if (cmd === 'check' && set) check(set)
    else {
      console.log('Uzycie: node tools/levels.js fill <set> | check <set>')
      process.exitCode = 1
    }
  } catch (e) {
    console.log(`[BLAD] ${e.message}`)
    process.exitCode = 1
  }
}

main()
