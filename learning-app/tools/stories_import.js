/**
 * Import opowiesci z formatu zwartego (wynik zlecen, docs/narzedzia/zlecenia.md) do content/<kurs>/stories/<id>.json
 * + wpis w "stories" w course.json. Istniejace pliki o tym samym ID sa nadpisywane (wpis w course.json - bez duplikatu).
 *
 * Uzycie: node tools/stories_import.js <kurs> <plik.json>
 * Plik: [{ id, title, lang, level, sentences: [[tekst, tlumaczenie], ...], glossary: { slowo: tlumaczenie } }]
 * Potem: node tools/tts.js check <kurs>, przeglad, node tools/tts.js stories <kurs>.
 */
const fs = require('fs')
const path = require('path')

const CONTENT_DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content')

function importStories(kurs, items) {
  const coursePath = path.join(CONTENT_DIR, kurs, 'course.json')
  const course = JSON.parse(fs.readFileSync(coursePath, 'utf8'))
  course.stories = course.stories || []
  fs.mkdirSync(path.join(CONTENT_DIR, kurs, 'stories'), { recursive: true })
  for (const s of items) {
    const data = {
      id: s.id,
      title: s.title,
      lang: s.lang,
      level: s.level,
      sentences: s.sentences.map(([text, translation]) => ({ text, translation })),
      glossary: Object.fromEntries(Object.entries(s.glossary).map(([k, t]) => [k, { t }])),
    }
    fs.writeFileSync(path.join(CONTENT_DIR, kurs, 'stories', `${s.id}.json`), JSON.stringify(data, null, 4) + '\n', 'utf8')
    const entry = { id: s.id, title: s.title, file: `stories/${s.id}.json` }
    const i = course.stories.findIndex((x) => x.id === s.id)
    if (i >= 0) course.stories[i] = entry
    else course.stories.push(entry)
    console.log(`${kurs}/${s.id}: ${s.level} „${s.title}”, zdan ${data.sentences.length}, slowniczek ${Object.keys(data.glossary).length}`)
  }
  fs.writeFileSync(coursePath, JSON.stringify(course, null, 4) + '\n', 'utf8')
}

function main() {
  const [kurs, file] = process.argv.slice(2)
  if (!kurs || !file) {
    console.log('Uzycie: node tools/stories_import.js <kurs> <plik.json>')
    process.exitCode = 1
    return
  }
  importStories(kurs, JSON.parse(fs.readFileSync(file, 'utf8')))
}

module.exports = { importStories }

if (require.main === module) main()
