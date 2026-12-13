/**
 * Biblioteka narzedzia do talii fiszek. Uklad tresci:
 * index.json -> kursy -> <kurs>/course.json -> pliki talii. Operacje plikowe i sciezki.
 */
const fs = require('fs')
const path = require('path')

const CONTENT_DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content')

function norm(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function loadIndex() {
  return JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, 'index.json'), 'utf8'))
}

function listDecks() {
  const result = []
  for (const courseId of loadIndex().courses || []) {
    const course = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, courseId, 'course.json'), 'utf8'))
    for (const deck of course.decks || []) {
      const rel = [courseId, deck.file].join('/').replace(/\\/g, '/')
      result.push({ courseId, deckId: deck.id, file: path.join(CONTENT_DIR, courseId, deck.file), rel })
    }
  }
  return result
}

// Przyjmuje deckId, sciezke wzgledna, nazwe pliku (z .json lub bez) albo obiekt z listDecks
function resolveDeck(name) {
  if (name && typeof name === 'object' && name.file && name.rel) return name
  const base = path.basename(String(name))
  const baseNoExt = base.replace(/\.json$/, '')
  for (const deck of listDecks()) {
    const deckBase = path.basename(deck.file)
    if (name === deck.deckId || name === deck.rel || base === deckBase || baseNoExt === deckBase.replace(/\.json$/, '')) return deck
  }
  throw new Error(`Nie znaleziono talii: ${name}`)
}

function filePrefix(fileOrName) {
  const ref = fileOrName && typeof fileOrName === 'object' ? fileOrName.file : fileOrName
  const base = path.basename(String(ref)).replace(/\.json$/, '')
  const match = base.match(/deck_?(\w+)$/)
  if (match) return 'd' + match[1]
  // podgrupy typu wiecej_01.json -> w01 (ID kart w01_0001); przeniesione karty zachowuja swoje stare ID
  const group = base.match(/^([a-z])[a-z]*_(\d+)$/i)
  return group ? group[1].toLowerCase() + group[2] : 'd' + base.replace(/\W/g, '')
}

function nextId(deck, prefix) {
  const used = new Set(deck.cards.map((c) => c.id).filter(Boolean))
  let n = 1
  while (used.has(prefix + '_' + String(n).padStart(4, '0'))) n++
  return prefix + '_' + String(n).padStart(4, '0')
}

function load(name) {
  return JSON.parse(fs.readFileSync(resolveDeck(name).file, 'utf8'))
}

function save(name, deck) {
  fs.writeFileSync(resolveDeck(name).file, JSON.stringify(deck, null, 4) + '\n', 'utf8')
}

module.exports = { CONTENT_DIR, norm, filePrefix, nextId, load, save, listDecks, resolveDeck, loadIndex }
