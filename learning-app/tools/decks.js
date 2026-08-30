/**
 * Narzedzie CLI do zarzadzania taliami fiszek.
 *
 * Uzycie:
 *   node tools/decks.js check                       - duplikaty (w plikach i miedzy nimi), braki ID, statystyki
 *   node tools/decks.js fix                         - migracja pl/en -> front/back, deduplikacja, nadanie ID
 *   node tools/decks.js add <plik> <front> <back>   - dodaje karte (odmawia przy duplikacie; --force wymusza)
 *   node tools/decks.js remove <plik> <front>       - usuwa karty o podanym froncie
 */
const fs = require('fs')
const path = require('path')
const { CONTENT_DIR, norm, filePrefix, nextId, load, save } = require('./lib')

function listFiles() {
  return fs.readdirSync(CONTENT_DIR).filter((f) => /^deck_.*\.json$/.test(f)).sort()
}

function check() {
  const files = listFiles()
  const cross = new Map()
  let issues = 0
  for (const file of files) {
    let deck
    try {
      deck = load(file)
    } catch (e) {
      console.log(`[BLAD JSON] ${file}: ${e.message}`)
      issues++
      continue
    }
    const cards = deck.cards || []
    const fronts = new Map()
    const ids = new Set()
    let missingId = 0
    for (let i = 0; i < cards.length; i++) {
      const front = norm(cards[i].front ?? cards[i].pl)
      if (!cards[i].id) missingId++
      else if (ids.has(cards[i].id)) {
        console.log(`[DUP ID] ${file}: ${cards[i].id}`)
        issues++
      } else ids.add(cards[i].id)
      if (fronts.has(front)) {
        console.log(`[DUP FRONT] ${file} #${i + 1} "${cards[i].front ?? cards[i].pl}" (jak #${fronts.get(front) + 1})`)
        issues++
      } else fronts.set(front, i)
      if (!cross.has(front)) cross.set(front, [])
      cross.get(front).push(file)
    }
    const langs = `${deck.frontLang ?? '?'}/${deck.backLang ?? '?'}`
    console.log(`${file}: ${cards.length} kart | brakID=${missingId} | jezyki=${langs}`)
  }
  for (const [front, usedIn] of cross) {
    if (usedIn.length > 1) {
      console.log(`[DUP MIEDZY PLIKAMI] "${front}" w: ${usedIn.join(', ')}`)
      issues++
    }
  }
  console.log(issues === 0 ? 'OK - brak problemow' : `Problemow: ${issues}`)
  process.exitCode = issues === 0 ? 0 : 1
}

function fix() {
  for (const file of listFiles()) {
    const deck = load(file)
    const before = (deck.cards || []).length
    let changed = false
    if (deck.cards.some((c) => c.pl !== undefined)) {
      deck.cards = deck.cards.map((c) => ({ id: c.id, front: c.front ?? c.pl, back: c.back ?? c.en }))
      changed = true
    }
    if (deck.frontLang !== deck.frontLang || !deck.frontLang) { deck.frontLang = 'pl'; changed = true }
    if (!deck.backLang) { deck.backLang = 'en'; changed = true }
    const seen = new Set()
    const deduped = deck.cards.filter((c) => {
      const key = norm(c.front)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    if (deduped.length !== before) changed = true
    deck.cards = deduped
    deck.cards.forEach((c) => { if (!c.id) { c.id = nextId(deck, filePrefix(file)); changed = true } })
    if (changed) save(file, deck)
    console.log(`${file}: ${before} -> ${deck.cards.length} kart (usunieto duplikaty: ${before - deck.cards.length})`)
  }
}

function add(file, front, back) {
  if (!file || !front || !back) {
    console.log('Uzycie: node tools/decks.js add <plik> <front> <back> [--force]')
    process.exitCode = 1
    return
  }
  const force = process.argv.includes('--force')
  const deck = load(file)
  const key = norm(front)
  const clash = []
  for (const other of listFiles()) {
    const d = load(other)
    if ((d.cards || []).some((c) => norm(c.front ?? c.pl) === key)) clash.push(other)
  }
  if (clash.length && !force) {
    console.log(`DUPLIKAT "${front}" juz wystepuje w: ${clash.join(', ')} — uzyj --force aby wymusic`)
    process.exitCode = 1
    return
  }
  const id = nextId(deck, filePrefix(file))
  deck.cards.push({ id, front, back })
  save(file, deck)
  console.log(`Dodano ${id}: "${front}" -> "${back}"`)
}

function remove(file, frontText) {
  if (!file || !frontText) {
    console.log('Uzycie: node tools/decks.js remove <plik> <front>')
    process.exitCode = 1
    return
  }
  const deck = load(file)
  const before = (deck.cards || []).length
  deck.cards = deck.cards.filter((c) => norm(c.front ?? c.pl) !== norm(frontText))
  if (deck.cards.length === before) {
    console.log(`Nie znaleziono "${frontText}" w ${file}`)
    process.exitCode = 1
    return
  }
  save(file, deck)
  console.log(`Usunieto ${before - deck.cards.length} kart z ${file} (zostalo ${deck.cards.length})`)
}

const [cmd, ...args] = process.argv.slice(2)
if (cmd === 'check') check()
else if (cmd === 'fix') fix()
else if (cmd === 'add') add(args[0], args[1], args[2])
else if (cmd === 'remove') remove(args[0], args[1])
else console.log('Uzycie: node tools/decks.js <check|fix|add <plik> <front> <back>|remove <plik> <front>>')
