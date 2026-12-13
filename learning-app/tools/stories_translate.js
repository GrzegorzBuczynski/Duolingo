/**
 * Opowiesci dla innej pary jezykow (zlecenie B, docs/narzedzia/zlecenia.md): teksty i nagrania ze zrodlowego
 * kursu bez zmian, nowe tylko tytul, tlumaczenia zdan i slowniczek.
 *
 * Uzycie:
 *   node tools/stories_translate.js export <kurs_zrodlowy> <plik.json> [od] [do]  - wsad dla modelu (opowiesci od..do, od 1)
 *   node tools/stories_translate.js import <kurs_zrodlowy> <kurs_docelowy> <plik.json>
 * Wsad i wynik: [{ id, title, sentences: [[tekst, tlumaczenie], ...], glossary: { slowo: tlumaczenie } }]
 * Import niczego nie zapisuje, gdy w wyniku czegos brakuje albo tekst rozni sie od zrodla.
 * Potem: node tools/tts.js check <kurs_docelowy>, przeglad jezykowy, node tools/course.js check.
 */
const fs = require('fs')
const path = require('path')

const CONTENT_DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content')
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const writeJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 4) + '\n', 'utf8')
const coursePath = (kurs) => path.join(CONTENT_DIR, kurs, 'course.json')

function loadStories(kurs) {
  return (readJson(coursePath(kurs)).stories || []).map((s) => readJson(path.join(CONTENT_DIR, kurs, s.file)))
}

function cmdExport(kurs, file, from = 1, to = Infinity) {
  const items = loadStories(kurs).slice(Number(from) - 1, Number(to)).map((s) => ({
    id: s.id,
    title: s.title,
    sentences: s.sentences.map((x) => [x.text, x.translation]),
    glossary: Object.fromEntries(Object.entries(s.glossary).map(([k, g]) => [k, g.t])),
  }))
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(items, null, 1) + '\n', 'utf8')
  console.log(`${file}: ${items.map((s) => s.id).join(', ')}`)
}

// Bledy zgodnosci wyniku ze zrodlem; pusta tablica = mozna zapisac
function problems(src, item) {
  if (!src) return ['nie ma takiej opowiesci w kursie zrodlowym']
  const out = []
  const filled = (t) => typeof t === 'string' && t.trim() !== ''
  if (!filled(item.title)) out.push('brak tytulu')
  const sentences = item.sentences || []
  if (sentences.length !== src.sentences.length) out.push(`zdan ${sentences.length}, w zrodle ${src.sentences.length}`)
  src.sentences.forEach((s, i) => {
    const [text, translation] = sentences[i] || []
    if (text !== s.text) out.push(`zdanie ${i + 1}: inny tekst: ${text}`)
    if (!filled(translation)) out.push(`zdanie ${i + 1}: brak tlumaczenia`)
  })
  const glossary = item.glossary || {}
  for (const k of Object.keys(src.glossary)) if (!filled(glossary[k])) out.push(`slowniczek: brak „${k}”`)
  for (const k of Object.keys(glossary)) if (!src.glossary[k]) out.push(`slowniczek: nadmiarowe „${k}”`)
  return out
}

/** Zapis przetlumaczonych opowiesci; zwraca liste problemow (niepusta = nic nie zapisano). */
function importTranslated(srcKurs, dstKurs, items) {
  const sources = new Map(loadStories(srcKurs).map((s) => [s.id, s]))
  const bad = items.flatMap((item) => problems(sources.get(item.id), item).map((p) => `${item.id}: ${p}`))
  if (bad.length) return bad
  const course = readJson(coursePath(dstKurs))
  const entries = new Map((course.stories || []).map((s) => [s.id, s]))
  fs.mkdirSync(path.join(CONTENT_DIR, dstKurs, 'stories'), { recursive: true })
  for (const item of items) {
    const src = sources.get(item.id)
    writeJson(path.join(CONTENT_DIR, dstKurs, 'stories', `${item.id}.json`), {
      ...src,
      title: item.title,
      sentences: src.sentences.map((s, i) => ({ ...s, translation: item.sentences[i][1] })),
      glossary: Object.fromEntries(Object.entries(src.glossary).map(([k, g]) => [k, { ...g, t: item.glossary[k] }])),
    })
    entries.set(item.id, { id: item.id, title: item.title, file: `stories/${item.id}.json` })
  }
  // kolejnosc jak w kursie zrodlowym
  const order = [...sources.keys()]
  course.stories = [...entries.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  writeJson(coursePath(dstKurs), course)
  console.log(`${dstKurs}: zapisano ${items.length} (razem ${course.stories.length})`)
  return []
}

function cmdImport(srcKurs, dstKurs, file) {
  const bad = importTranslated(srcKurs, dstKurs, readJson(file))
  if (!bad.length) return
  console.log(`Nie zapisano, problemow: ${bad.length}\n  ${bad.join('\n  ')}`)
  process.exitCode = 1
}

function main() {
  const [cmd, ...args] = process.argv.slice(2)
  if (cmd === 'export' && args.length >= 2) cmdExport(...args)
  else if (cmd === 'import' && args.length === 3) cmdImport(...args)
  else {
    console.log('Uzycie: node tools/stories_translate.js export <kurs_zrodlowy> <plik.json> [od] [do] | import <kurs_zrodlowy> <kurs_docelowy> <plik.json>')
    process.exitCode = 1
  }
}

module.exports = { importTranslated, loadStories }

if (require.main === module) main()
