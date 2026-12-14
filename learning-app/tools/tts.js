/**
 * Nagrania opowiesci i kart z generatora mowy + konwersja do AAC (ffmpeg). Generator na jezyk:
 * Piper (lokalne glosy neuronowe, tools/tts_piper.py, modele w data/piper/) dla jezykow z PIPER_VOICES,
 * inaczej glos Windows (System.Speech, tools/tts.ps1).
 * Zdania: tempo normalne (audio) i wolne (audioSlow, do Sluchania); slowa slowniczka: tempo normalne.
 * Pliki: media/<jezyk>/tts/<sha1(glos|tempo|tekst)>.m4a (poza gitem), sciezki zapisywane w JSON opowiesci.
 *
 * Uzycie:
 *   node tools/tts.js voices                   - glosy: Piper (data/piper) i Windows (nazwa|kultura)
 *   node tools/tts.js check [kurs]             - kazde slowo opowiesci ma wpis w slowniczku (glossary)
 *   node tools/tts.js stories [kurs] [--force] - nagrania brakujacych zdan i slow; --force nagrywa od nowa
 *   node tools/tts.js cards <kurs> [--force]   - nagrania kart kursu (tyl, a przod gdy nie jest po polsku)
 *   node tools/tts.js sentences [--force]      - nagrania zdan lekcji sciezki (content/sentences, EN/ES/FR)
 *   node tools/tts.js lessons <kurs> [--force] - nagrania obcych slow lekcji z plikow (content/<kurs>/lesson-audio.json)
 *   node tools/tts.js words [--force]          - pojedyncze slowa zdan (kafelki): content/words/<jezyk>.json
 *   node tools/tts.js verbs [jezyk]            - formy, przyklady i slowa czasownikow (content/verbs/items)
 * Kopie nagran trafiaja tez do data/<kurs>/tts/ (zrodla, poza gitem).
 */
const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')
const { spawnSync } = require('child_process')

const CONTENT_DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content')
const MEDIA_DIR = path.join(__dirname, '..', 'media')
const DATA_DIR = path.join(__dirname, '..', '..', 'data')
const BATCH = 200
const SENTENCE_LANGS = ['en', 'es', 'fr']
const RATE_NORMAL = 0
const RATE_SLOW = -4
const BITRATE = '48k'
const VOICE_CULTURE = { en: 'en-', es: 'es-', fr: 'fr-', pl: 'pl-' }
// Piper: glos na jezyk (pierwszenstwo przed Windows); tempo wolne = dluzsze gloski (length_scale)
const PIPER_DIR = path.join(DATA_DIR, 'piper')
// Licencje glosow: tylko pozwalajace na uzytek komercyjny (MODEL_CARD glosu), wypisane w pages/SourcesPage.jsx
const PIPER_VOICES = { en: 'en_GB-cori-high', fr: 'fr_FR-siwis-medium', es: 'es_ES-davefx-medium' }
const PIPER_PREFIX = 'piper:'
const PIPER_LENGTH = { [RATE_NORMAL]: 1.0, [RATE_SLOW]: 1.5 }
const PYTHON = process.env.PYTHON || 'python'

// Klucz slowa w slowniczku - ta sama regula co w frontendzie (components/story/words.js)
function wordKey(token) { return token.replace(/[’`]/g, "'").toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') }
function words(text) { return text.split(/\s+/).map(wordKey).filter(Boolean) }

function fail(msg) { throw new Error(msg) }

function runPowerShell(args) {
  const res = spawnSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-File', path.join(__dirname, 'tts.ps1'), ...args,
  ], { encoding: 'utf8' })
  if (res.status !== 0) fail('PowerShell: ' + (res.stderr || res.stdout || 'nieznany blad').trim())
  return res
}

function runFfmpeg(args) {
  const res = spawnSync('ffmpeg', args, { encoding: 'utf8' })
  if (res.status !== 0) fail('ffmpeg: ' + (res.stderr || res.stdout || 'nieznany blad').trim())
}

function courseIds(kurs) {
  const all = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, 'index.json'), 'utf8')).courses || []
  if (kurs && !all.includes(kurs)) fail('Nie znaleziono kursu: ' + kurs)
  return kurs ? [kurs] : all
}

// Opowiesci kursu: course.json "stories": [{id, title, file}], file wzgledem content/<kurs>/
function storiesOf(courseId) {
  const coursePath = path.join(CONTENT_DIR, courseId, 'course.json')
  if (!fs.existsSync(coursePath)) return []
  const course = JSON.parse(fs.readFileSync(coursePath, 'utf8'))
  return (course.stories || []).map((s) => ({ id: s.id, file: path.join(CONTENT_DIR, courseId, s.file) }))
}

// Poziomy CEFR - jak Levels.ORDER w backendzie
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

function checkStory(courseId, story) {
  let errors = 0
  const data = JSON.parse(fs.readFileSync(story.file, 'utf8'))
  const sid = data.id || story.id
  if (data.id !== story.id) {
    console.log(`[BLAD] ${courseId}/${story.id}: plik ma id "${data.id}"`)
    errors++
  }
  if (!data.lang) {
    console.log(`[BLAD] ${courseId}/${sid}: brak pola lang`)
    errors++
  }
  if (!LEVELS.includes(data.level)) {
    console.log(`[BLAD] ${courseId}/${sid}: pole level musi byc jednym z ${LEVELS.join(', ')} (jest: ${data.level})`)
    errors++
  }
  const glossary = data.glossary || {}
  const used = new Set()
  ;(data.sentences || []).forEach((s, i) => {
    if (!s.text || !s.translation) {
      console.log(`[BLAD] ${courseId}/${sid}: zdanie ${i + 1} bez tekstu lub tlumaczenia`)
      errors++
      return
    }
    for (const key of words(s.text)) {
      used.add(key)
      if (!glossary[key]?.t) {
        console.log(`[BRAK] ${courseId}/${sid}: "${key}" (zdanie ${i + 1})`)
        errors++
      }
    }
  })
  for (const key of Object.keys(glossary)) {
    if (!used.has(key)) console.log(`[NIEUZYTE] ${courseId}/${sid}: "${key}"`)
  }
  return { errors, data }
}

function checkAll(kurs) {
  let total = 0
  const loaded = []
  for (const courseId of courseIds(kurs)) {
    for (const story of storiesOf(courseId)) {
      const r = checkStory(courseId, story)
      total += r.errors
      loaded.push({ courseId, story, data: r.data })
    }
  }
  console.log(total === 0 ? `OK - brak bledow (opowiesci: ${loaded.length})` : `Bledow: ${total}`)
  return { total, loaded }
}

function listVoices() {
  return runPowerShell(['-List']).stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
}

// Pojedyncze slowa i krotkie hasla (bez znaku konca zdania): glos angielski ma duzy losowy rozrzut dlugosci glosek
// i polykal poczatki ("she" brzmialo jak "he") - dla nich stala dlugosc, wolniej i z kropka, a gdy slowo wyjdzie rozciagniete - z przecinkiem
// albo wykrzyknikiem (tts_piper.py). `tag` wchodzi do nazwy
// pliku: nowe ustawienia = nowe nazwy (przegladarki trzymaja nagrania w pamieci przez rok).
const PIPER_SHORT = { en: { tag: 'slowo1', endings: ['.', ',', '!'], lengthScale: 1.1, noiseScale: 0.3, noiseW: 0 } }
const shortConfig = (voice, lang, item) => (
  voice.startsWith(PIPER_PREFIX) && !/[.!?…]$/.test(item.text) ? PIPER_SHORT[lang] : null
)

// Poprawki zgloszonej wymowy: tts-poprawki.json { "en|she": numer ustawienia } (dopisuje tools/reports.js audio).
// Kolejne ustawienia glosu do wyprobowania; numer wchodzi do nazwy pliku.
const FIXES_FILE = path.join(__dirname, 'tts-poprawki.json')
const FIX_SETTINGS = [
  { endings: ['.', ',', '!'], lengthScale: 1.2, noiseScale: 0.1, noiseW: 0 },
  { endings: [',', '.'], lengthScale: 1.1, noiseScale: 0.5, noiseW: 0.3 },
  { endings: ['!', '.'], lengthScale: 1.0, noiseScale: 0.667, noiseW: 0.8 },
  { endings: ['...', '.'], lengthScale: 1.3, noiseScale: 0.3, noiseW: 0.2 },
]
let fixes = null
const fixNumber = (lang, text) => {
  fixes = fixes ?? JSON.parse(fs.readFileSync(FIXES_FILE, 'utf8'))
  return fixes[`${lang}|${text}`] ?? 0
}

/** Nazwa pliku nagrania: skrot glosu, tempa, tekstu i ustawien. */
function audioName(voice, lang, item, variant = fixNumber(lang, item.text)) {
  const short = shortConfig(voice, lang, item)
  const fix = voice.startsWith(PIPER_PREFIX) ? variant : 0
  return crypto.createHash('sha1').update(`${voice}${short ? `#${short.tag}` : ''}${fix ? `#poprawka${fix}` : ''}|${item.rate}|${item.text}`).digest('hex').slice(0, 12) + '.m4a'
}

/**
 * Tekst, tempo i obecny plik (rel) nagrania o podanej nazwie, szukane wsrod podanych tekstow; null, gdy zaden nie pasuje.
 * Nazwa moze byc sprzed poprawek - zgloszenie pamieta plik, ktory uzytkownik slyszal.
 */
function identify(lang, name, texts) {
  const voice = voiceFor(lang)
  for (const text of texts.filter(Boolean)) {
    for (const rate of [RATE_NORMAL, RATE_SLOW]) {
      for (let variant = fixNumber(lang, text); variant >= 0; variant--) {
        if (audioName(voice, lang, { text, rate }, variant) === name) return { text, rate, rel: `${lang}/tts/${audioName(voice, lang, { text, rate })}` }
      }
    }
  }
  return null
}

/** Nagrywa tekst kolejnym ustawieniem i zapamietuje je; { rel, variant } albo null, gdy ustawienia sie skonczyly. */
function recordAgain({ lang, text, rate }) {
  const variant = fixNumber(lang, text) + 1
  if (variant > FIX_SETTINGS.length) return null
  fixes[`${lang}|${text}`] = variant
  let rel = null
  synthesize([{ text, rate, set: (p) => { rel = p } }], voiceFor(lang), lang, false, null)
  fs.writeFileSync(FIXES_FILE, JSON.stringify(Object.fromEntries(Object.entries(fixes).sort()), null, 1) + '\n', 'utf8')
  return { rel, variant }
}

const piperJob = (voice, lang, item) => {
  const setting = FIX_SETTINGS[fixNumber(lang, item.text) - 1]
  const fix = setting && /[.!?…]$/.test(item.text) ? { ...setting, endings: [''] } : setting // zdanie ma juz znak konca
  const short = fix ?? shortConfig(voice, lang, item)
  const job = { text: item.text, model: piperModel(voice), lengthScale: PIPER_LENGTH[item.rate] ?? 1.0, out: item.wav }
  return short ? { ...job, endings: short.endings, lengthScale: job.lengthScale * short.lengthScale, noiseScale: short.noiseScale, noiseW: short.noiseW } : job
}

const piperModel = (voice) => path.join(PIPER_DIR, voice.slice(PIPER_PREFIX.length) + '.onnx')

// Glos dla jezyka: Piper, jesli jest model w data/piper, inaczej pierwszy pasujacy glos Windows (lista raz)
let windowsVoices = null
function voiceFor(lang) {
  const piper = PIPER_VOICES[lang]
  if (piper) {
    if (fs.existsSync(piperModel(PIPER_PREFIX + piper))) return PIPER_PREFIX + piper
    console.log(`[UWAGA] brak modelu Piper ${piper} - pobierz: ${PYTHON} -m piper.download_voices --download-dir ../data/piper ${piper}`)
  }
  windowsVoices = windowsVoices || listVoices()
  return pickVoice(windowsVoices, lang)
}

const NO_VOICE = (lang) => `[BRAK GLOSU] ${lang}: dodaj glos Piper (PIPER_VOICES w tools/tts.js) albo Windows (Ustawienia > Czas i jezyk > Mowa)`

function runPiper(jobsFile) {
  const res = spawnSync(PYTHON, [path.join(__dirname, 'tts_piper.py'), jobsFile], { encoding: 'utf8' })
  ;(res.stdout || '').split(/\r?\n/).filter((l) => l.startsWith('[UWAGA]')).forEach((l) => console.log('  ' + l))
  if (res.status !== 0) fail('Piper: ' + (res.stderr || res.stdout || 'nieznany blad (pip install piper-tts)').trim())
}

// Pierwszy glos, ktorego kultura zaczyna sie od prefiksu jezyka
function pickVoice(voiceLines, lang) {
  const prefix = (VOICE_CULTURE[lang] || '?').toLowerCase()
  for (const line of voiceLines) {
    const [name, culture = ''] = line.split('|')
    if (culture.toLowerCase().startsWith(prefix)) return name
  }
  return null
}

/**
 * Nagrania dla listy pozycji {text, rate, set(sciezkaWzgledna)}: plik juz jest (i nie --force) -> tylko set;
 * inaczej synteza (PowerShell, partiami) + AAC. archiveDir - dodatkowa kopia plikow (zrodla w data/<kurs>).
 * Zwraca {created, cached}.
 */
function synthesize(items, voice, lang, force, archiveDir) {
  // osobny katalog na proces: rownolegle procesy nagrywaja te same teksty i kasowalyby sobie pliki
  const tmpDir = path.join(os.tmpdir(), 'mojelingo-tts', String(process.pid))
  const todo = []
  const twins = [] // ten sam tekst co wczesniejsza pozycja - ten sam plik, nagrywany raz
  const queued = new Set()
  let cached = 0
  for (const item of items) {
    item.name = audioName(voice, lang, item)
    item.rel = `${lang}/tts/${item.name}`
    item.abs = path.join(MEDIA_DIR, lang, 'tts', item.name)
    if (queued.has(item.name)) {
      twins.push(item)
    } else if (fs.existsSync(item.abs) && !force) {
      cached++
      queued.add(item.name)
      finish(item, archiveDir)
    } else {
      queued.add(item.name)
      item.wav = path.join(tmpDir, item.name.replace(/\.m4a$/, '.wav'))
      todo.push(item)
    }
  }
  fs.mkdirSync(tmpDir, { recursive: true })
  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH)
    const jobsFile = path.join(tmpDir, `jobs-${process.pid}.json`)
    const piper = voice.startsWith(PIPER_PREFIX)
    const jobs = batch.map((it) => (piper
      ? piperJob(voice, lang, it)
      : { text: it.text, voice, rate: it.rate, out: it.wav }))
    fs.writeFileSync(jobsFile, JSON.stringify(jobs), 'utf8')
    try {
      if (piper) runPiper(jobsFile)
      else runPowerShell(['-Jobs', jobsFile])
    } finally {
      fs.rmSync(jobsFile, { force: true })
    }
    for (const item of batch) {
      fs.mkdirSync(path.dirname(item.abs), { recursive: true })
      // nazwa docelowa dopiero po udanej konwersji - przerwany proces nie zostawia ucietego nagrania
      const part = `${item.abs}.${process.pid}.part`
      runFfmpeg(['-v', 'error', '-y', '-i', item.wav, '-ac', '1', '-c:a', 'aac', '-b:a', BITRATE,
        '-map_metadata', '-1', '-movflags', '+faststart', '-f', 'ipod', part])
      fs.renameSync(part, item.abs)
      fs.unlinkSync(item.wav)
      finish(item, archiveDir)
    }
    if (todo.length > BATCH) console.log(`  nagrano ${Math.min(i + BATCH, todo.length)}/${todo.length}`)
  }
  fs.rmSync(tmpDir, { recursive: true, force: true })
  twins.forEach((item) => finish(item, archiveDir))
  return { created: todo.length, cached }
}

function finish(item, archiveDir) {
  if (archiveDir) {
    const copy = path.join(archiveDir, item.name)
    if (!fs.existsSync(copy)) {
      fs.mkdirSync(archiveDir, { recursive: true })
      fs.copyFileSync(item.abs, copy)
    }
  }
  item.set(item.rel)
}

function cmdStories(kurs, force) {
  const { total, loaded } = checkAll(kurs)
  if (total > 0) {
    process.exitCode = 1
    return
  }
  for (const { courseId, story, data } of loaded) {
    const voice = voiceFor(data.lang)
    if (!voice) {
      console.log(`${NO_VOICE(data.lang)} - ${data.id} bez nagran`)
      continue
    }
    // zdania (normalne i wolne) oraz slowa slowniczka - nagrywane jest obce slowo (klucz), nie tlumaczenie
    const items = []
    for (const s of data.sentences) {
      items.push({ text: s.text, rate: RATE_NORMAL, set: (p) => { s.audio = p } })
      items.push({ text: s.text, rate: RATE_SLOW, set: (p) => { s.audioSlow = p } })
    }
    for (const [key, gloss] of Object.entries(data.glossary || {})) {
      items.push({ text: key, rate: RATE_NORMAL, set: (p) => { gloss.audio = p } })
    }
    const r = synthesize(items, voice, data.lang, force, path.join(DATA_DIR, courseId, 'tts'))
    fs.writeFileSync(story.file, JSON.stringify(data, null, 4) + '\n', 'utf8')
    console.log(`${courseId}/${data.id}: glos ${voice}, nowe ${r.created}, z pamieci ${r.cached}`)
  }
}

// Tekst karty do wypowiedzenia: bez dopiskow w nawiasach, "a / b" -> "a, b"
function speechText(back) {
  return String(back || '').replace(/\([^)]*\)/g, ' ').replace(/\s*\/\s*/g, ', ').replace(/\s+/g, ' ').trim()
}

/**
 * Nagrania kart kursu (tyl, a przod gdy nie jest po polsku): pliki w data/<kurs>/tts/ (+ index.json: karta -> tekst,
 * plik) i media/<jezyk>/tts/; mapa karta -> nagranie w content/<kurs>/audio.json - jedyne zrodlo dzwieku kart.
 */
function cmdCards(kurs, force) {
  if (!kurs) fail('Podaj kurs, np. node tools/tts.js cards english')
  const { loadCourse } = require('./course')
  const c = loadCourse(kurs)
  const lang = c.course.lang
  const voice = voiceFor(lang)
  if (!voice) {
    console.log(`${NO_VOICE(lang)} - kurs ${kurs} bez nagran kart`)
    return
  }
  const audio = {}
  const manifest = {}
  const seen = new Set()
  const items = []
  for (const group of c.subgroups) {
    for (const card of group.cards) {
      const text = speechText(card.back)
      if (seen.has(card.id) || !text) continue
      seen.add(card.id)
      items.push({ text, rate: RATE_NORMAL, set: (p) => {
        audio[card.id] = p
        manifest[card.id] = { text, file: path.basename(p) }
      } })
    }
  }
  const archive = path.join(DATA_DIR, kurs, 'tts')
  console.log(`${kurs}: ${items.length} kart, glos ${voice}`)
  const r = synthesize(items, voice, lang, force, archive)
  // Przod karty w jezyku obcym (np. hiszpanski w fr_es) - tez wlasne nagranie; polskiego przodu nie nagrywamy
  const fronts = {}
  const frontLang = c.course.sourceLang
  const frontVoice = frontLang && frontLang !== 'pl' ? voiceFor(frontLang) : null
  if (frontVoice) {
    const frontItems = []
    const seenFront = new Set()
    for (const group of c.subgroups) {
      for (const card of group.cards) {
        const text = speechText(card.front)
        if (seenFront.has(card.id) || !text) continue
        seenFront.add(card.id)
        frontItems.push({ text, rate: RATE_NORMAL, set: (p) => {
          fronts[card.id] = p
          manifest[card.id] = { ...manifest[card.id], front: { text, file: path.basename(p) } }
        } })
      }
    }
    const f = synthesize(frontItems, frontVoice, frontLang, force, archive)
    console.log(`${kurs}: przody (${frontLang}, glos ${frontVoice}): nowe ${f.created}, z pamieci ${f.cached}`)
  }
  const sorted = (obj) => Object.fromEntries(Object.keys(obj).sort().map((k) => [k, obj[k]]))
  const out = { lang, voice, cards: sorted(audio) }
  if (frontVoice) Object.assign(out, { frontLang, frontVoice, fronts: sorted(fronts) })
  fs.writeFileSync(path.join(CONTENT_DIR, kurs, 'audio.json'), JSON.stringify(out, null, 1) + '\n', 'utf8')
  fs.writeFileSync(path.join(archive, 'index.json'), JSON.stringify(sorted(manifest), null, 1) + '\n', 'utf8')
  console.log(`${kurs}: nowe ${r.created}, z pamieci ${r.cached} -> content/${kurs}/audio.json, data/${kurs}/tts/`)
}

/** Zdania lekcji sciezki (content/sentences/<poziom>.json) - nagranie w kazdym jezyku z glosem. */
function cmdSentences(force) {
  const { loadAll, save } = require('./sentences')
  for (const { file, data } of loadAll()) {
    for (const lang of SENTENCE_LANGS) {
      const voice = voiceFor(lang)
      if (!voice) {
        console.log(`${NO_VOICE(lang)} - zdania ${data.level} bez nagran`)
        continue
      }
      const items = data.lessons.flatMap((l) => l.sentences).map((s) => ({
        text: s[lang], rate: RATE_NORMAL, set: (p) => { s.audio = { ...s.audio, [lang]: p } },
      }))
      const r = synthesize(items, voice, lang, force, path.join(DATA_DIR, 'sentences', 'tts', lang))
      console.log(`${data.level} ${lang}: glos ${voice}, nowe ${r.created}, z pamieci ${r.cached}`)
    }
    save(file, data)
  }
}

/**
 * Obce slowa pytania lekcji z pliku: prawe strony par, odpowiedzi "Jak jest '...'?", slowo do odsluchania.
 * Pytania gramatyczne i "Co znaczy" (odpowiedzi po polsku) - bez nagran.
 */
function lessonTexts(q) {
  if (q.type === 'matching') return q.pairs.map((p) => p[1])
  if (q.type === 'multiple_choice' && /^Jak jest /.test(q.question)) return q.options
  if (q.type === 'listening') return [q.word]
  return []
}

/** Nagrania lekcji z plikow: tekst -> plik w content/<kurs>/lesson-audio.json (dokleja je LessonService). */
function cmdLessons(kurs, force) {
  if (!kurs) fail('Podaj kurs, np. node tools/tts.js lessons english')
  courseIds(kurs)
  const dir = path.join(CONTENT_DIR, kurs)
  const course = JSON.parse(fs.readFileSync(path.join(dir, 'course.json'), 'utf8'))
  const voice = voiceFor(course.lang)
  if (!voice) fail(NO_VOICE(course.lang))
  const texts = new Set()
  for (const lesson of (course.path || []).flatMap((u) => u.lessons).filter((l) => l.file)) {
    JSON.parse(fs.readFileSync(path.join(dir, lesson.file), 'utf8')).questions.flatMap(lessonTexts).forEach((t) => texts.add(t))
  }
  const audio = {}
  const items = [...texts].sort().map((text) => ({ text, rate: RATE_NORMAL, set: (p) => { audio[text] = p } }))
  const r = synthesize(items, voice, course.lang, force, path.join(DATA_DIR, kurs, 'tts'))
  const sorted = Object.fromEntries(Object.keys(audio).sort().map((k) => [k, audio[k]]))
  fs.writeFileSync(path.join(dir, 'lesson-audio.json'), JSON.stringify({ texts: sorted }, null, 1) + '\n', 'utf8')
  console.log(`${kurs}: lekcje z plikow - nowe ${r.created}, z pamieci ${r.cached}`)
}

/**
 * Slowa do kafelkow (word_blocks): ze zdan lekcji sciezki i z lekcji z plikow, klucz = wordKey.
 * Slowa opowiesci (kafelki Sluchania) maja nagrania w slowniczku opowiesci.
 */
function cmdWords(force) {
  const { loadAll } = require('./sentences')
  const found = Object.fromEntries(SENTENCE_LANGS.map((l) => [l, new Set()]))
  for (const { data } of loadAll()) {
    for (const s of data.lessons.flatMap((l) => l.sentences)) {
      for (const lang of SENTENCE_LANGS) words(s[lang]).forEach((w) => found[lang].add(w))
    }
  }
  for (const kurs of courseIds()) {
    const dir = path.join(CONTENT_DIR, kurs)
    const course = JSON.parse(fs.readFileSync(path.join(dir, 'course.json'), 'utf8'))
    if (!found[course.lang]) continue
    for (const lesson of (course.path || []).flatMap((u) => u.lessons).filter((l) => l.file)) {
      JSON.parse(fs.readFileSync(path.join(dir, lesson.file), 'utf8')).questions
        .filter((q) => q.type === 'word_blocks').flatMap((q) => q.blocks)
        .map(wordKey).filter(Boolean).forEach((w) => found[course.lang].add(w))
    }
  }
  fs.mkdirSync(path.join(CONTENT_DIR, 'words'), { recursive: true })
  for (const lang of SENTENCE_LANGS) {
    const voice = voiceFor(lang)
    if (!voice) {
      console.log(`${NO_VOICE(lang)} - slowa bez nagran`)
      continue
    }
    const audio = {}
    const items = [...found[lang]].sort().map((text) => ({ text, rate: RATE_NORMAL, set: (p) => { audio[text] = p } }))
    const r = synthesize(items, voice, lang, force, path.join(DATA_DIR, 'sentences', 'tts', lang))
    const sorted = Object.fromEntries(Object.keys(audio).sort().map((k) => [k, audio[k]]))
    fs.writeFileSync(path.join(CONTENT_DIR, 'words', `${lang}.json`), JSON.stringify({ texts: sorted }, null, 1) + '\n', 'utf8')
    console.log(`slowa ${lang}: nowe ${r.created}, z pamieci ${r.cached}`)
  }
}

/** Nagrania trybu Czasowniki: wszystkie teksty pliku czasownika (tools/verbs/zbuduj.js); mapa tekst -> plik w polu audio. */
function cmdVerbs(only) {
  const { builtItems, writeJson } = require('./verbs/zbuduj')
  const items = builtItems()
  for (const lang of SENTENCE_LANGS.filter((l) => !only || l === only)) {
    const voice = voiceFor(lang)
    if (!voice) {
      console.log(`${NO_VOICE(lang)} - czasowniki bez nagran`)
      continue
    }
    const jobs = items.filter((it) => it.texts[lang]).flatMap(({ item, texts }) => {
      item.audio[lang] = {}
      return [...texts[lang]].map(([key, text]) => ({ text, rate: RATE_NORMAL, set: (p) => { item.audio[lang][key] = p } }))
    })
    const r = synthesize(jobs, voice, lang, false, null)
    console.log(`czasowniki ${lang}: nowe ${r.created}, z pamieci ${r.cached}`)
    if (!only) items.forEach(({ file, item }) => writeJson(file, item)) // z jezykiem: tylko nagrania (kilka procesow naraz)
  }
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  const force = rest.includes('--force')
  const kurs = rest.find((a) => a !== '--force')
  if (cmd === 'voices') {
    for (const [lang, v] of Object.entries(PIPER_VOICES)) {
      console.log(`${PIPER_PREFIX}${v}|${lang} ${fs.existsSync(piperModel(PIPER_PREFIX + v)) ? '(jest)' : '(brak modelu w data/piper)'}`)
    }
    listVoices().forEach((line) => console.log(line))
  }
  else if (cmd === 'check') process.exitCode = checkAll(kurs).total > 0 ? 1 : 0
  else if (cmd === 'stories') cmdStories(kurs, force)
  else if (cmd === 'lessons') cmdLessons(kurs, force)
  else if (cmd === 'words') cmdWords(force)
  else if (cmd === 'verbs') cmdVerbs(kurs)
  else if (cmd === 'sentences') cmdSentences(force)
  else if (cmd === 'cards') cmdCards(kurs, force)
  else {
    console.log('Uzycie: node tools/tts.js voices | check [kurs] | stories [kurs] [--force] | cards <kurs> [--force] | sentences [--force] | lessons <kurs> [--force] | words [--force] | verbs [jezyk]')
    process.exitCode = 1
  }
}

module.exports = { identify, recordAgain, speechText, wordKey, words }

if (require.main === module) {
  try {
    main()
  } catch (e) {
    console.log('[BLAD] ' + e.message)
    process.exitCode = 1
  }
}
