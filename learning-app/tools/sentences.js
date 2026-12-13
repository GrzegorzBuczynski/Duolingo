/**
 * Zdania do lekcji sciezki: wspolne dla wszystkich kursow content/sentences/<poziom>.json
 * { level, lessons: [{ id, title, sentences: [{ pl, en, es, fr, audio: {jezyk: plik} }] }] }.
 * Pytania (uklad z kafelkow, wybor, sluchanie, wpisywanie) sklada backend (content/SentenceLessons.java).
 * ID lekcji ("a1-01") sa stale - po nich zapisuje sie postep; nowe lekcje tylko dopisujemy na koncu.
 *
 * Uzycie (z learning-app/):
 *   node tools/sentences.js import <poziom> <plik.txt>  - dopisuje lekcje (wiersz "# Temat", potem PL|EN|ES|FR)
 *   node tools/sentences.js check                       - komplet jezykow, interpunkcja, powtorki, nagrania
 * Nagrania: node tools/tts.js sentences
 */
const fs = require('fs')
const path = require('path')

const DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content', 'sentences')
const MEDIA_DIR = path.join(__dirname, '..', 'media')
const LANGS = ['pl', 'en', 'es', 'fr']
const MIN_SENTENCES = 6 // mniej - za malo zlych odpowiedzi i kafelkow

const fileOf = (level) => path.join(DIR, `${level}.json`)

function loadAll() {
  if (!fs.existsSync(DIR)) return []
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()
    .map((f) => ({ file: path.join(DIR, f), data: JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) }))
}

function save(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n', 'utf8')
}

/** Tekst zlecenia -> [{ title, sentences }]; wiersz bez "|" to temat, naglowek "PL|EN|ES|FR" pomijany. */
function parse(text) {
  const lessons = []
  text.replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).forEach((line, i) => {
    if (!line || line.startsWith('```') || /^PL\|EN/i.test(line)) return
    if (!line.includes('|')) {
      lessons.push({ title: line.replace(/^#+\s*/, ''), sentences: [] })
      return
    }
    const parts = line.split('|').map((p) => p.trim())
    if (parts.length !== LANGS.length || !lessons.length) throw new Error(`wiersz ${i + 1}: ${line}`)
    lessons[lessons.length - 1].sentences.push(Object.fromEntries(LANGS.map((l, k) => [l, parts[k]])))
  })
  return lessons
}

function cmdImport(level, source) {
  const file = fileOf(level)
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { level, lessons: [] }
  const titles = new Set(data.lessons.map((l) => l.title))
  let added = 0
  for (const lesson of parse(fs.readFileSync(source, 'utf8'))) {
    if (titles.has(lesson.title)) {
      console.log(`[POMINIETE] ${level}: temat "${lesson.title}" juz jest`)
      continue
    }
    const id = `${level.toLowerCase().replace('.', '-')}-${String(data.lessons.length + 1).padStart(2, '0')}`
    data.lessons.push({ id, ...lesson })
    added++
  }
  fs.mkdirSync(DIR, { recursive: true })
  save(file, data)
  console.log(`${level}: dopisano ${added} lekcji (razem ${data.lessons.length})`)
}

function check() {
  const errors = []
  const ids = new Set()
  const seen = new Map()
  let lessons = 0
  let unrecorded = 0
  for (const { file, data } of loadAll()) {
    if (path.basename(file) !== `${data.level}.json`) errors.push(`${path.basename(file)}: level "${data.level}"`)
    for (const lesson of data.lessons) {
      lessons++
      if (ids.has(lesson.id)) errors.push(`powtorzone ID ${lesson.id}`)
      ids.add(lesson.id)
      if (lesson.sentences.length < MIN_SENTENCES) errors.push(`${lesson.id}: za malo zdan (${lesson.sentences.length})`)
      for (const s of lesson.sentences) {
        for (const l of LANGS) {
          if (!/[.!?…]$/.test(s[l] || '')) errors.push(`${lesson.id}: ${l} bez tekstu lub znaku konca: "${s[l] ?? ''}"`)
          const key = `${l}|${(s[l] || '').toLowerCase()}`
          if (seen.has(key)) errors.push(`${lesson.id}: zdanie ${l} juz w ${seen.get(key)}: "${s[l]}"`)
          seen.set(key, lesson.id)
          if (l !== 'pl' && !(s.audio?.[l] && fs.existsSync(path.join(MEDIA_DIR, s.audio[l])))) unrecorded++
        }
      }
    }
  }
  errors.forEach((e) => console.log('[BLAD] ' + e))
  if (unrecorded) console.log(`[UWAGA] bez nagrania: ${unrecorded} (node tools/tts.js sentences)`)
  console.log(errors.length ? `Bledow: ${errors.length}` : `OK - lekcji: ${lessons}`)
  return errors.length
}

module.exports = { loadAll, save }

if (require.main === module) {
  const [cmd, level, source] = process.argv.slice(2)
  if (cmd === 'import' && level && source) cmdImport(level, source)
  else if (cmd === 'check') process.exitCode = check() ? 1 : 0
  else {
    console.log('Uzycie: node tools/sentences.js import <poziom> <plik.txt> | check')
    process.exitCode = 1
  }
}
