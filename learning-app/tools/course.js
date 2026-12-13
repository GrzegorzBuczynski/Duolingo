/**
 * Narzedzie CLI do spojnosci kursow: talie kursu rozwiazane tak jak w backendzie (talie z plikow
 * + kategorie zestawow slownictwa + kolektory z content/collectors/), duplikaty miedzy podgrupami kursu,
 * kolektory (manifesty, limit kart) i deduplikacja talii z plikow wzgledem reszty kursu.
 *
 * Uzycie:
 *   node tools/course.js check [kurs] [--all]          - bramka: duplikaty miedzy podgrupami, kolektory, limit;
 *                                                        --all wypisuje tez synonimy (ten sam tyl / przod)
 *   node tools/course.js decks <kurs>                  - lista talii kursu (kolektory, podgrupy, liczby kart)
 *   node tools/course.js dedupe <kurs> <talia> [--map <plik>] [--write] [--sql <plik>]
 *       usuwa z talii z pliku karty, ktore sa juz w innej podgrupie kursu (ten sam przod i tyl,
 *       albo para z pliku --map "stareId=noweId"); --sql zapisuje SQL przenoszacy postep na karty, ktore zostaja.
 *       Bez --write tylko raport.
 *   node tools/course.js tracker                       - zapisuje docs/tracker.md: co i ile ma kazdy kurs
 *                                                        (slowa i opowiesci na poziom, nagrania) wzgledem celow
 *                                                        z tools/tracker-cele.json
 */
const fs = require('fs')
const path = require('path')
const { CONTENT_DIR, loadIndex } = require('./lib')

const COLLECTOR_MAX = 1300 // umownie ok. 1000 slow na poziom (decyzja wlasciciela), z zapasem; bez talii z plikow
const { LEVELS, baseLevel, levelSuffix } = require('./level-list')
const { loadAll: loadSentences } = require('./sentences')

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))

// Porownanie tekstow: male litery, pojedyncze spacje, bez koncowej interpunkcji; nawiasy zostaja
// (to rozroznienia znaczen, np. "pepper (vegetable)").
function key(text) {
  return String(text || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?;:,]+$/, '')
}

// Tyl karty: jak key, bez angielskiego "to " przed bezokolicznikiem ("to ask" = "ask")
function backKey(text) {
  return key(text).replace(/^to (?=\p{L})/u, '')
}

/** Cala karta do porownan: duplikat = ten sam przod i ten sam tyl w calosci (nie pojedyncze slowo). */
function pairKey(front, back) {
  return `${key(front)}|${backKey(back)}`
}

/** Numer dopisania pojecia: ID nadane przez vocab.js build (s1n0001) - jego numer, starsze ID (s1e..., s1f...) - 0. */
const addedNo = (id) => Number(/n(\d+)$/.exec(id)?.[1] ?? 0)

// Warianty: "a, b" / "a / b" / "a; b"; bez dopiskow w nawiasach
function variants(text) {
  return key(text).replace(/\([^)]*\)/g, ' ').split(/[,/;]/).map((s) => backKey(s.trim().replace(/\s+/g, ' '))).filter(Boolean)
}

/**
 * Kurs jak w ContentService: subgroups - talie z plikow i kategorie slownictwa,
 * collectors - kolektory z podgrupami, ktore kurs ma (pomijane: skipped).
 */
function loadCourse(courseId) {
  const course = readJson(path.join(CONTENT_DIR, courseId, 'course.json'))
  const subgroups = []
  for (const d of course.decks || []) {
    const file = path.join(CONTENT_DIR, courseId, d.file)
    const data = readJson(file)
    subgroups.push({ id: d.id, refs: [d.id], title: d.title, kind: 'plik', file, data, cards: data.cards || [] })
  }
  // jak VocabDeckBuilder: pojecie dajace w tej parze jezykow karte, ktora juz jest w kursie (takze w talii z pliku),
  // jest pomijane - duplikat to identyczna cala karta, liczony zawsze w obrebie jednego kursu
  const seen = new Set(subgroups.flatMap((s) => s.cards.map((card) => pairKey(card.front, card.back))))
  for (const setId of course.vocab || []) {
    const set = readJson(path.join(CONTENT_DIR, 'vocab', `${setId}.json`))
    // z identycznych kart zostaje starsze pojecie (postep uzytkownikow), niezaleznie od kolejnosci kategorii
    const kept = new Set([...set.concepts].sort((a, b) => addedNo(a.id) - addedNo(b.id))
      .filter((c) => c.text[course.sourceLang] && c.text[course.lang])
      .filter((c) => {
        const pair = pairKey(c.text[course.sourceLang], c.text[course.lang])
        return !seen.has(pair) && seen.add(pair)
      }))
    for (const cat of set.categories) {
      const cards = set.concepts
        .filter((c) => c.category === cat.id && kept.has(c))
        .map((c) => ({ id: c.id, front: c.text[course.sourceLang], back: c.text[course.lang], level: c.level }))
      // jak VocabDeckBuilder: talia na kategorie i poziom; poziom domowy kategorii - ID bez przyrostka
      for (const level of LEVELS) {
        const own = cards.filter((c) => c.level === level)
        if (!own.length) continue
        const home = level === cat.level
        const ref = `${setId}/${cat.id}`
        subgroups.push({
          id: `${courseId}-${setId}-${cat.id}${home ? '' : '-' + levelSuffix(level)}`,
          refs: home ? [`${ref}@${level}`, ref] : [`${ref}@${level}`],
          level, title: cat.names.pl || cat.id, kind: 'slownictwo', cards: own,
        })
      }
    }
  }
  const collectors = []
  for (const name of course.collectors || []) {
    const file = path.join(CONTENT_DIR, 'collectors', `${name}.json`)
    if (!fs.existsSync(file)) {
      collectors.push({ name, missingFile: true, parts: [], skipped: [], cards: [] })
      continue
    }
    const manifest = readJson(file)
    const parts = []
    const skipped = []
    for (const ref of manifest.parts || []) {
      // "zestaw/NN" - talia kategorii na poziomie kolektora; ID talii z pliku - bez zmian
      const key = ref.includes('/') && manifest.level ? `${ref}@${manifest.level}` : ref
      const deck = subgroups.find((s) => s.refs.includes(key))
      if (deck) parts.push(deck)
      else skipped.push(ref)
    }
    const seen = new Set()
    const cards = parts.flatMap((p) => p.cards).filter((c) => !seen.has(c.id) && seen.add(c.id))
    collectors.push({ name, id: `${courseId}-${name}`, title: manifest.title, level: manifest.level, parts, skipped, cards })
  }
  return { id: courseId, course, subgroups, collectors }
}

/**
 * Duplikaty miedzy kartami podgrup kursu: to samo ID, ta sama para (cala karta); osobno synonimy:
 * ten sam tyl albo ten sam przod.
 */
function findDuplicates({ subgroups }) {
  const byId = new Map()
  const byBack = new Map()
  const byFront = new Map()
  const push = (map, k, entry) => map.set(k, [...(map.get(k) || []), entry])
  for (const deck of subgroups) {
    for (const card of deck.cards) {
      const entry = { deck, card }
      push(byId, card.id, entry)
      push(byBack, backKey(card.back), entry)
      push(byFront, key(card.front), entry)
    }
  }
  const groups = (map) => [...map.values()].filter((list) => list.length > 1)
  const sameId = groups(byId)
  const samePair = []
  const sameBack = []
  for (const list of groups(byBack)) {
    const pairs = new Map()
    for (const e of list) push(pairs, key(e.card.front), e)
    const exact = [...pairs.values()].filter((l) => l.length > 1)
    samePair.push(...exact)
    if (pairs.size > 1) sameBack.push(list)
  }
  const sameFront = groups(byFront).filter((list) => new Set(list.map((e) => backKey(e.card.back))).size > 1)
  return { sameId, samePair, sameBack, sameFront }
}

// collectorOf: ID podgrupy -> tytul kolektora (w komunikatach widac, czy duplikat jest miedzy kolektorami)
const whereIn = (collectorOf) => (e) => `${e.deck.title}${collectorOf.has(e.deck.id) ? ` «${collectorOf.get(e.deck.id)}»` : ''}`
  + ` [${e.card.id}] "${e.card.front}|${e.card.back}"`
const collectorsOf = (list, collectorOf) => new Set(list.map((e) => collectorOf.get(e.deck.id) ?? '-'))

function check(onlyCourse, showAll) {
  let errors = 0
  let warnings = 0
  const err = (msg) => { console.log(`[BLAD] ${msg}`); errors++ }
  const warn = (msg) => { console.log(`[UWAGA] ${msg}`); warnings++ }
  const usedManifests = new Set()
  const courseIds = (loadIndex().courses || []).filter((id) => !onlyCourse || id === onlyCourse)
  if (onlyCourse && !courseIds.length) throw new Error(`Nie ma kursu ${onlyCourse} w index.json`)

  for (const courseId of courseIds) {
    const c = loadCourse(courseId)
    if (!c.subgroups.length) continue
    const owner = new Map()
    for (const col of c.collectors) {
      usedManifests.add(col.name)
      if (col.missingFile) {
        err(`${courseId}: brak manifestu content/collectors/${col.name}.json`)
        continue
      }
      // pusty kolektor poziomu (np. C2 przed dodaniem slow) to stan oczekiwany - backend go pomija
      if (!col.parts.length && !col.level) warn(`${courseId}: kolektor ${col.name} nie ma w tym kursie zadnej podgrupy`)
      const vocabCards = col.parts.filter((p) => p.kind === 'slownictwo').reduce((n, p) => n + p.cards.length, 0)
      if (vocabCards > COLLECTOR_MAX) err(`${courseId}: kolektor ${col.name} ma ${vocabCards} kart slownictwa (limit ${COLLECTOR_MAX})`)
      for (const part of col.parts) {
        if (owner.has(part.id)) err(`${courseId}: podgrupa ${part.title} (${part.id}) w kolektorach ${owner.get(part.id)} i ${col.name}`)
        else owner.set(part.id, col.name)
      }
    }
    const collectorOf = new Map(c.collectors.flatMap((col) => col.parts.map((p) => [p.id, col.title])))
    const where = whereIn(collectorOf)
    const d = findDuplicates(c)
    d.sameId.forEach((l) => err(`${courseId}: ta sama karta w kilku podgrupach: ${l.map(where).join(' ; ')}`))
    d.samePair.forEach((l) => err(`${courseId}: duplikat: ${l.map(where).join(' ; ')}`))
    // miedzy kolektorami: wspolne karty sa bledem (wyzej); homonimy (ten sam tyl, inne znaczenie) to uwaga
    const crossBack = d.sameBack.filter((l) => collectorsOf(l, collectorOf).size > 1)
    // synonimy / wieloznacznosc - nie duplikat, ale warto przejrzec (--all pokazuje liste)
    if (showAll) {
      d.sameBack.forEach((l) => warn(`${courseId}: ten sam tyl, rozne przody: ${l.map(where).join(' ; ')}`))
      d.sameFront.forEach((l) => warn(`${courseId}: ten sam przod, rozne tylne strony: ${l.map(where).join(' ; ')}`))
    } else if (d.sameBack.length + d.sameFront.length) {
      warn(`${courseId}: synonimy/wieloznacznosci do przegladu: ten sam tyl ${d.sameBack.length}`
        + ` (w tym miedzy kolektorami ${crossBack.length}), ten sam przod ${d.sameFront.length} (--all)`)
    }
    const cardCollectors = new Map()
    for (const col of c.collectors) for (const card of col.cards) cardCollectors.set(card.id, [...(cardCollectors.get(card.id) || []), col.title])
    for (const [cardId, cols] of cardCollectors) if (cols.length > 1) err(`${courseId}: karta ${cardId} w kilku kolektorach: ${cols.join(', ')}`)
    if (c.collectors.length) {
      const loose = c.subgroups.filter((s) => !owner.has(s.id))
      if (loose.length) warn(`${courseId}: podgrupy poza kolektorami: ${loose.map((s) => s.title).join(', ')}`)
    }
    const sizes = c.collectors.filter((col) => !col.missingFile).map((col) => `${col.title} ${col.cards.length}`)
    console.log(`${courseId}: podgrupy ${c.subgroups.length}, karty ${c.subgroups.reduce((n, s) => n + s.cards.length, 0)}`
      + (sizes.length ? ` | kolektory: ${sizes.join(', ')}` : ''))
  }

  // manifesty: podgrupa, ktorej nie ma w zadnym kursie, to literowka
  const dir = path.join(CONTENT_DIR, 'collectors')
  if (!onlyCourse && fs.existsSync(dir)) {
    const all = (loadIndex().courses || []).map(loadCourse)
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
      const name = f.replace(/\.json$/, '')
      if (!usedManifests.has(name)) warn(`manifest ${f} nie jest uzyty w zadnym course.json`)
      for (const ref of readJson(path.join(dir, f)).parts || []) {
        // kategoria zestawu moze nie miec slow danego poziomu - wazne, ze istnieje (na jakimkolwiek poziomie)
        const known = (s) => s.refs.some((r) => r === ref || r.startsWith(`${ref}@`))
        if (!all.some((c) => c.subgroups.some(known))) err(`manifest ${f}: podgrupa "${ref}" nie istnieje w zadnym kursie`)
      }
    }
  }
  console.log(errors === 0 ? `OK - brak bledow${warnings ? ` (uwagi: ${warnings})` : ''}` : `Bledow: ${errors}, uwag: ${warnings}`)
  process.exitCode = errors === 0 ? 0 : 1
}

function decks(courseId) {
  const c = loadCourse(courseId)
  for (const col of c.collectors) {
    console.log(`★ ${col.title} (${col.id}): ${col.cards.length} kart`)
    col.parts.forEach((p) => console.log(`    ${p.title} (${p.id}): ${p.cards.length}`))
    if (col.skipped.length) console.log(`    pominiete (brak w kursie): ${col.skipped.join(', ')}`)
  }
  const inCollector = new Set(c.collectors.flatMap((col) => col.parts.map((p) => p.id)))
  const loose = c.subgroups.filter((s) => !inCollector.has(s.id))
  if (loose.length) console.log('Poza kolektorami:')
  loose.forEach((s) => console.log(`    ${s.title} (${s.id}): ${s.cards.length}`))
}

/** Plik "stareId=noweId" (linie; # komentarz) -> Map */
function readMap(file) {
  const map = new Map()
  if (!file) return map
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const raw = line.replace(/#.*/, '').trim()
    if (!raw) continue
    const [from, to] = raw.split('=').map((s) => s.trim())
    if (!from || !to) throw new Error(`Zla linia mapy: ${line}`)
    map.set(from, to)
  }
  return map
}

function dedupe(courseId, deckId, opts) {
  const c = loadCourse(courseId)
  const deck = c.subgroups.find((s) => s.id === deckId && s.kind === 'plik')
  if (!deck) throw new Error(`Talia z pliku ${deckId} nie nalezy do kursu ${courseId}`)
  const manual = readMap(opts.map)
  const others = c.subgroups.filter((s) => s !== deck).flatMap((s) => s.cards.map((card) => ({ deck: s, card })))
  const byId = new Map([...deck.cards.map((card) => ({ deck, card })), ...others].map((e) => [e.card.id, e]))
  const byBack = new Map()
  for (const e of others) for (const v of variants(e.card.back)) byBack.set(v, [...(byBack.get(v) || []), e])

  const merges = [] // { card, target, how }
  const review = []
  const keptBack = new Map() // duplikaty w obrebie talii
  for (const card of deck.cards) {
    if (manual.has(card.id)) {
      const target = byId.get(manual.get(card.id))
      if (!target || target.card === card) throw new Error(`Mapa: ${card.id} -> ${manual.get(card.id)} - nie ma takiej karty w kursie`)
      merges.push({ card, target, how: 'mapa' })
      continue
    }
    const exactBack = others.filter((e) => backKey(e.card.back) === backKey(card.back))
    const match = exactBack.find((e) => key(e.card.front) === key(card.front))
    if (match) {
      merges.push({ card, target: match, how: 'tyl+przod' })
      continue
    }
    const inDeck = keptBack.get(backKey(card.back))
    if (inDeck && key(inDeck.front) === key(card.front)) {
      merges.push({ card, target: { deck, card: inDeck }, how: 'w talii' })
      continue
    }
    keptBack.set(backKey(card.back), card)
    const loose = [...new Set(variants(card.back).flatMap((v) => byBack.get(v) || []))]
    if (loose.length) review.push({ card, loose })
  }

  console.log(`${deck.title} (${deck.id}): ${deck.cards.length} kart, do usuniecia ${merges.length}, do przegladu ${review.length}`)
  for (const m of merges) console.log(`  - [${m.how}] ${m.card.id} "${m.card.front}|${m.card.back}" -> ${m.target.card.id} "${m.target.card.front}|${m.target.card.back}" (${m.target.deck.title})`)
  if (review.length) console.log('Do przegladu (podobny tyl, inny przod; prawdziwe duplikaty dopisz do --map):')
  for (const r of review) console.log(`  ? ${r.card.id} "${r.card.front}|${r.card.back}" ~ ${r.loose.map((e) => `${e.card.id} "${e.card.front}|${e.card.back}"`).join(' ; ')}`)

  if (opts.sql) {
    const sql = ['-- Przeniesienie postepu z kart usunietych przez tools/course.js dedupe na karty, ktore zostaja.',
      '-- Docelowa karta z wlasnym stanem zachowuje go (stary wiersz zostaje osierocony - nieszkodliwy).', 'BEGIN;']
    for (const m of merges) {
      sql.push(`UPDATE flashcard_state f SET card_id = '${m.target.card.id}' WHERE course_id = '${courseId}' AND card_id = '${m.card.id}'`
        + ` AND NOT EXISTS (SELECT 1 FROM flashcard_state g WHERE g.user_id = f.user_id AND g.course_id = f.course_id AND g.card_id = '${m.target.card.id}');`)
    }
    sql.push('COMMIT;')
    fs.writeFileSync(opts.sql, sql.join('\n') + '\n', 'utf8')
    console.log(`SQL przeniesienia postepu: ${opts.sql}`)
  }
  if (opts.write) {
    const removed = new Set(merges.map((m) => m.card.id))
    deck.data.cards = deck.cards.filter((card) => !removed.has(card.id))
    fs.writeFileSync(deck.file, JSON.stringify(deck.data, null, 4) + '\n', 'utf8')
    // slad scalen (do przenoszenia postepu innych uzytkownikow / odtworzenia decyzji)
    const log = path.join(__dirname, 'scalenia', `${courseId}-${deckId}.txt`)
    const head = fs.existsSync(log) ? '' : `# Karty usuniete z ${deckId} przez tools/course.js dedupe: stareId=noweId (kurs ${courseId}).\n`
    const lines = merges.map((m) => `${m.card.id}=${m.target.card.id}  # ${m.card.front} [${m.how}]`)
    fs.mkdirSync(path.dirname(log), { recursive: true })
    fs.appendFileSync(log, head + lines.join('\n') + '\n', 'utf8')
    console.log(`Zapisano ${path.relative(process.cwd(), deck.file)}: ${deck.data.cards.length} kart; scalenia: ${path.relative(process.cwd(), log)}.`
      + ' Uruchom check i zrestartuj backend.')
  } else if (merges.length) {
    console.log('Tylko raport - dodaj --write, zeby usunac karty.')
  }
}

const WORDS_PER_LESSON = 8 // jak LevelPath.WORDS_PER_LESSON
const TRACKER_FILE = path.join(__dirname, '..', '..', 'docs', 'tracker.md')

// Co i ile ma kurs: slowa na poziom (kolektory z level), opowiesci na poziom, nagrania kart i opowiesci
function courseStatus(courseId) {
  const c = loadCourse(courseId)
  const words = Object.fromEntries(LEVELS.map((l) => [l, 0]))
  const noLevel = []
  for (const col of c.collectors) {
    if (LEVELS.includes(col.level)) words[col.level] += col.cards.length
    else if (!col.missingFile) noLevel.push(col.title)
  }
  const cardIds = new Set(c.subgroups.flatMap((s) => s.cards.map((card) => card.id)))
  const audioFile = path.join(CONTENT_DIR, courseId, 'audio.json')
  const ownAudio = fs.existsSync(audioFile)
    ? Object.keys(readJson(audioFile).cards || {}).filter((id) => cardIds.has(id)).length : 0
  const stories = (c.course.stories || []).map((s) => {
    const data = readJson(path.join(CONTENT_DIR, courseId, s.file))
    return { title: data.title, level: data.level, sentences: data.sentences.length,
      recorded: data.sentences.every((x) => x.audio) }
  })
  // lekcje z plikow + zdaniowe + generowane etapy (jak LevelPath w backendzie: podgrupa raz, porcje po ok. 8 slow)
  const fileLessons = (c.course.path || []).reduce((n, u) => n + u.lessons.length, 0)
  const usedParts = new Set()
  let levelLessons = loadSentences().reduce((n, s) => n + s.data.lessons.length, 0)
  for (const col of [...c.collectors].filter((x) => LEVELS.includes(x.level))
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))) {
    for (const part of col.parts) {
      if (usedParts.has(part.id) || !part.cards.length) continue
      usedParts.add(part.id)
      levelLessons += Math.ceil(part.cards.length / WORDS_PER_LESSON)
    }
  }
  return { c, words, noLevel, cards: cardIds.size, ownAudio, stories, lessons: fileLessons + levelLessons }
}

function tracker() {
  const goals = readJson(path.join(__dirname, 'tracker-cele.json'))
  const ids = (loadIndex().courses || []).filter((id) => !(goals.skip || []).includes(id))
  const today = new Date().toISOString().slice(0, 10)
  const out = [
    '# Tracker treści kursów',
    '',
    `> Plik generowany: \`node tools/course.js tracker\` (z \`learning-app/\`), stan na ${today}. Nie edytuj ręcznie —`,
    '> cele zmieniasz w `learning-app/tools/tracker-cele.json`, treść w kursach ([datasety.md](narzedzia/datasety.md),',
    '> [opowiesci.md](narzedzia/opowiesci.md)). Poziom słów = pole `level` kolektora, poziom opowieści = `level` w pliku opowieści.',
    '',
    '## Podsumowanie',
    '',
    `| Kurs | Słowa | Opowieści (etap ${goals.stories.next} / cel ${goals.stories.goal}) | Nagrania kart | Lekcje ścieżki |`,
    '|---|---|---|---|---|',
  ]
  const details = []
  const todo = []
  for (const id of ids) {
    const s = courseStatus(id)
    const name = `${s.c.course.name} (\`${id}\`)`
    const wordsTotal = Object.values(s.words).reduce((a, b) => a + b, 0)
    out.push(`| ${name} | ${wordsTotal} | ${s.stories.length} | ${s.ownAudio}/${s.cards} | ${s.lessons} |`)
    details.push('', `## ${name}`, '', `${s.c.course.sourceLang} → ${s.c.course.lang}; kart w kursie: ${s.cards}.`, '',
      '| Poziom | Słowa: jest / cel | Opowieści: jest / etap |', '|---|---|---|')
    for (const l of LEVELS) {
      const st = s.stories.filter((x) => x.level === l).length
      const next = goals.stories.nextByLevel[l] ?? 0
      details.push(`| ${l} | ${s.words[l]} / ${goals.words[l] ?? 0} | ${st} / ${next} |`)
      // nadwyzka poziomu lezy w podpoziomach (B1.1, B2.1...) - cel poziomu liczy je razem
      const inLevel = LEVELS.filter((x) => baseLevel(x) === l).reduce((n, x) => n + s.words[x], 0)
      const missW = (goals.words[l] ?? 0) - inLevel
      const missS = next - st
      if (missW > 0) todo.push(`- ${name}: słowa ${l} — brakuje ${missW}`)
      if (missS > 0) todo.push(`- ${name}: opowieści ${l} — brakuje ${missS} (etap ${goals.stories.next})`)
    }
    if (s.noLevel.length) details.push('', `Kolektory bez poziomu: ${s.noLevel.join(', ')}.`)
    if (s.stories.length) {
      details.push('', 'Opowieści:', '')
      for (const st of s.stories) {
        details.push(`- ${st.level ?? '?'} · ${st.title} — ${st.sentences} zdań${st.recorded ? '' : ' (bez nagrań — głos przeglądarki)'}`)
      }
    }
    if (s.ownAudio < s.cards) {
      todo.push(`- ${name}: nagrania kart — ${s.cards - s.ownAudio} bez własnego nagrania (\`node tools/tts.js cards ${id}\`)`)
    }
  }
  out.push(...details, '', '## Do zlecenia', '', ...(todo.length ? todo : ['- nic — wszystkie cele osiągnięte']), '')
  fs.writeFileSync(TRACKER_FILE, out.join('\n'), 'utf8')
  console.log(`Zapisano ${path.relative(process.cwd(), TRACKER_FILE)} (kursy: ${ids.length}, do zlecenia: ${todo.length})`)
}

function main() {
  const args = process.argv.slice(2)
  const opt = (name) => {
    const i = args.indexOf(name)
    return i >= 0 ? args.splice(i, 2)[1] : undefined
  }
  const flag = (name) => {
    const i = args.indexOf(name)
    return i >= 0 ? (args.splice(i, 1), true) : false
  }
  const map = opt('--map')
  const sql = opt('--sql')
  const write = flag('--write')
  const all = flag('--all')
  const [cmd, a, b] = args
  try {
    if (cmd === 'check') check(a, all)
    else if (cmd === 'decks' && a) decks(a)
    else if (cmd === 'dedupe' && a && b) dedupe(a, b, { map, sql, write })
    else if (cmd === 'tracker') tracker()
    else {
      console.log('Uzycie: node tools/course.js check [kurs] [--all] | decks <kurs> | dedupe <kurs> <talia> [--map plik] [--sql plik] [--write] | tracker')
      process.exitCode = 1
    }
  } catch (e) {
    console.log(`[BLAD] ${e.message}`)
    process.exitCode = 1
  }
}

// decks.js add korzysta z tych samych regul duplikatow
module.exports = { loadCourse, pairKey }

if (require.main === module) main()
