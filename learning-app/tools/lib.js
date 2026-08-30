/**
 * Biblioteka narzedzia do talii fiszek. Sciezka tresci i operacje plikowe.
 */
const fs = require('fs')
const path = require('path')

const CONTENT_DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content')

function norm(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function filePrefix(file) {
  const base = String(file).replace(/\.json$/, '')
  const match = base.match(/deck_?(\w+)$/)
  return 'd' + (match ? match[1] : base.replace(/\W/g, ''))
}

function nextId(deck, prefix) {
  const used = new Set(deck.cards.map((c) => c.id).filter(Boolean))
  let n = 1
  while (used.has(prefix + '_' + String(n).padStart(4, '0'))) n++
  return prefix + '_' + String(n).padStart(4, '0')
}

function resolveFile(file) {
  if (fs.existsSync(path.join(CONTENT_DIR, file))) return file
  if (fs.existsSync(path.join(CONTENT_DIR, file + '.json'))) return file + '.json'
  return file
}

function load(file) {
  return JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, resolveFile(file)), 'utf8'))
}

function save(file, deck) {
  fs.writeFileSync(path.join(CONTENT_DIR, resolveFile(file)), JSON.stringify(deck, null, 4) + '\n', 'utf8')
}

module.exports = { CONTENT_DIR, norm, filePrefix, nextId, load, save }
