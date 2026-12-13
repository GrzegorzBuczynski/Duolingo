/**
 * Narzedzie CLI do zarzadzania taliami fiszek (talie podpiete w content/<kurs>/course.json).
 *
 * Uzycie:
 *   node tools/decks.js check                       - spojnosc kursow i talii, duplikaty (w plikach i miedzy nimi), braki ID, statystyki
 *   node tools/decks.js fix                         - migracja pl/en -> front/back, deduplikacja, nadanie ID
 *   node tools/decks.js add <talia> <front> <back>  - dodaje karte, np. add deck_1 "kot" "cat" (odmawia przy duplikacie; --force wymusza)
 *   node tools/decks.js remove <talia> <front>      - usuwa karty o podanym froncie, np. remove deck_1 "kot"
 */
const fs = require('fs')
const path = require('path')
const { CONTENT_DIR, norm, filePrefix, nextId, load, save, listDecks, resolveDeck, loadIndex } = require('./lib')

function check() {
  const cross = new Map()
  let issues = 0
  const courses = []
  for (const courseId of loadIndex().courses || []) {
    const coursePath = path.join(CONTENT_DIR, courseId, 'course.json')
    if (!fs.existsSync(coursePath)) {
      console.log(`[BLAD KURSU] ${courseId}: brak pliku course.json`)
      issues++
      continue
    }
    const course = JSON.parse(fs.readFileSync(coursePath, 'utf8'))
    if (course.id !== courseId) {
      console.log(`[BLAD KURSU] ${courseId}: course.json ma id="${course.id}"`)
      issues++
    }
    courses.push({ courseId, course })
  }
  const decks = []
  const deckIdOwners = new Map()
  for (const { courseId, course } of courses) {
    for (const d of course.decks || []) {
      const file = path.join(CONTENT_DIR, courseId, d.file)
      if (!fs.existsSync(file)) {
        console.log(`[BRAK PLIKU] ${courseId}/${d.id}: ${d.file}`)
        issues++
        continue
      }
      decks.push({ courseId, deckId: d.id, file, rel: [courseId, d.file].join('/').replace(/\\/g, '/') })
      if (!deckIdOwners.has(d.id)) deckIdOwners.set(d.id, [])
      deckIdOwners.get(d.id).push(courseId)
    }
  }
  // stan fiszek w bazie kluczuje sie po deck_id bez kursu - ID talii musi byc unikalne globalnie
  for (const [deckId, usedIn] of deckIdOwners) {
    if (usedIn.length > 1) {
      console.log(`[DUP ID TALII] ${deckId} w: ${usedIn.join(', ')}`)
      issues++
    }
  }
  const referenced = new Set(decks.map((d) => d.rel))
  for (const { courseId } of courses) {
    const dir = path.join(CONTENT_DIR, courseId, 'decks')
    if (!fs.existsSync(dir)) continue
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
      const rel = `${courseId}/decks/${f}`
      if (!referenced.has(rel)) {
        console.log(`[NIEPODPIETA TALIA] ${rel}`)
        issues++
      }
    }
  }
  for (const deck of decks) {
    let data
    try {
      data = load(deck)
    } catch (e) {
      console.log(`[BLAD JSON] ${deck.rel}: ${e.message}`)
      issues++
      continue
    }
    const cards = data.cards || []
    const fronts = new Map()
    const ids = new Set()
    let missingId = 0
    for (let i = 0; i < cards.length; i++) {
      const front = norm(cards[i].front ?? cards[i].pl)
      if (!cards[i].id) missingId++
      else if (ids.has(cards[i].id)) {
        console.log(`[DUP ID] ${deck.rel}: ${cards[i].id}`)
        issues++
      } else ids.add(cards[i].id)
      if (fronts.has(front)) {
        console.log(`[DUP FRONT] ${deck.rel} #${i + 1} "${cards[i].front ?? cards[i].pl}" (jak #${fronts.get(front) + 1})`)
        issues++
      } else fronts.set(front, i)
      if (!cross.has(front)) cross.set(front, [])
      cross.get(front).push(deck.rel)
    }
    const langs = `${data.frontLang ?? '?'}/${data.backLang ?? '?'}`
    console.log(`${deck.rel}: ${cards.length} kart | brakID=${missingId} | jezyki=${langs}`)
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
  for (const deck of listDecks()) {
    if (!fs.existsSync(deck.file)) {
      console.log(`[POMINIETO] ${deck.rel}: brak pliku`)
      continue
    }
    const data = load(deck)
    const before = (data.cards || []).length
    let changed = false
    if (data.cards.some((c) => c.pl !== undefined)) {
      data.cards = data.cards.map((c) => ({ id: c.id, front: c.front ?? c.pl, back: c.back ?? c.en }))
      changed = true
    }
    if (!data.frontLang) { data.frontLang = 'pl'; changed = true }
    if (!data.backLang) { data.backLang = 'en'; changed = true }
    const seen = new Set()
    const deduped = data.cards.filter((c) => {
      const key = norm(c.front)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    if (deduped.length !== before) changed = true
    data.cards = deduped
    data.cards.forEach((c) => { if (!c.id) { c.id = nextId(data, filePrefix(deck)); changed = true } })
    if (changed) save(deck, data)
    console.log(`${deck.rel}: ${before} -> ${data.cards.length} kart (usunieto duplikaty: ${before - data.cards.length})`)
  }
}

function resolveOrFail(name) {
  try {
    return resolveDeck(name)
  } catch (e) {
    console.log(e.message)
    process.exitCode = 1
    return null
  }
}

function add(name, front, back) {
  if (!name || !front || !back) {
    console.log('Uzycie: node tools/decks.js add <talia> <front> <back> [--force]   (np. add deck_1 "kot" "cat")')
    process.exitCode = 1
    return
  }
  const deckRef = resolveOrFail(name)
  if (!deckRef) return
  const force = process.argv.includes('--force')
  const deck = load(deckRef)
  const key = norm(front)
  const clash = []
  for (const other of listDecks()) {
    if (!fs.existsSync(other.file)) continue
    if ((load(other).cards || []).some((c) => norm(c.front ?? c.pl) === key)) clash.push(other.rel)
  }
  // cały kurs (także kategorie słownictwa): ten sam tył i wspólny wariant przodu = to samo słowo
  const { loadCourse, backKey, variants } = require('./course')
  const own = new Set(variants(front))
  for (const group of loadCourse(deckRef.courseId).subgroups) {
    const hit = group.cards.find((c) => backKey(c.back) === backKey(back) && variants(c.front).some((v) => own.has(v)))
    if (hit) clash.push(`${group.title} [${hit.id}] "${hit.front}|${hit.back}"`)
  }
  if (clash.length && !force) {
    console.log(`DUPLIKAT "${front}" juz wystepuje w: ${clash.join(', ')} — uzyj --force aby wymusic`)
    process.exitCode = 1
    return
  }
  const id = nextId(deck, filePrefix(deckRef))
  deck.cards.push({ id, front, back })
  save(deckRef, deck)
  console.log(`Dodano ${id}: "${front}" -> "${back}" (${deckRef.rel})`)
}

function remove(name, frontText) {
  if (!name || !frontText) {
    console.log('Uzycie: node tools/decks.js remove <talia> <front>   (np. remove deck_1 "kot")')
    process.exitCode = 1
    return
  }
  const deckRef = resolveOrFail(name)
  if (!deckRef) return
  const deck = load(deckRef)
  const before = (deck.cards || []).length
  deck.cards = deck.cards.filter((c) => norm(c.front ?? c.pl) !== norm(frontText))
  if (deck.cards.length === before) {
    console.log(`Nie znaleziono "${frontText}" w ${deckRef.rel}`)
    process.exitCode = 1
    return
  }
  save(deckRef, deck)
  console.log(`Usunieto ${before - deck.cards.length} kart z ${deckRef.rel} (zostalo ${deck.cards.length})`)
}

const [cmd, ...args] = process.argv.slice(2)
if (cmd === 'check') check()
else if (cmd === 'fix') fix()
else if (cmd === 'add') add(args[0], args[1], args[2])
else if (cmd === 'remove') remove(args[0], args[1])
else console.log('Uzycie: node tools/decks.js <check|fix|add <talia> <front> <back>|remove <talia> <front>>')
