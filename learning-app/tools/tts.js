/**
 * Nagrania opowiesci z generatora mowy Windows (System.Speech, tools/tts.ps1) + konwersja do AAC (ffmpeg).
 * Zdania: tempo normalne (audio) i wolne (audioSlow, do Sluchania); slowa slowniczka: tempo normalne.
 * Pliki: media/<jezyk>/tts/<sha1(glos|tempo|tekst)>.m4a (poza gitem), sciezki zapisywane w JSON opowiesci.
 *
 * Uzycie:
 *   node tools/tts.js voices                   - glosy Windows (nazwa|kultura)
 *   node tools/tts.js check [kurs]             - kazde slowo opowiesci ma wpis w slowniczku (glossary)
 *   node tools/tts.js stories [kurs] [--force] - nagrania brakujacych zdan i slow; --force nagrywa od nowa
 */
const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')
const { spawnSync } = require('child_process')

const CONTENT_DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content')
const MEDIA_DIR = path.join(__dirname, '..', 'media')
const RATE_NORMAL = 0
const RATE_SLOW = -4
const BITRATE = '48k'
const VOICE_CULTURE = { en: 'en-', es: 'es-', fr: 'fr-', pl: 'pl-' }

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

// Pierwszy glos, ktorego kultura zaczyna sie od prefiksu jezyka
function pickVoice(voiceLines, lang) {
  const prefix = (VOICE_CULTURE[lang] || '?').toLowerCase()
  for (const line of voiceLines) {
    const [name, culture = ''] = line.split('|')
    if (culture.toLowerCase().startsWith(prefix)) return name
  }
  return null
}

function cmdStories(kurs, force) {
  const { total, loaded } = checkAll(kurs)
  if (total > 0) {
    process.exitCode = 1
    return
  }
  const voiceLines = listVoices()
  const tmpDir = path.join(os.tmpdir(), 'mojelingo-tts')
  for (const { courseId, story, data } of loaded) {
    const voice = pickVoice(voiceLines, data.lang)
    if (!voice) {
      console.log(`[BRAK GLOSU] ${data.lang}: zainstaluj glos (Ustawienia > Czas i jezyk > Mowa) - ${data.id} bez nagran`)
      continue
    }
    // zdania (normalne i wolne) oraz slowa slowniczka - nagrywane jest obce slowo (klucz), nie tlumaczenie
    const items = []
    for (const s of data.sentences) {
      items.push({ text: s.text, rate: RATE_NORMAL, slot: 'audio', obj: s })
      items.push({ text: s.text, rate: RATE_SLOW, slot: 'audioSlow', obj: s })
    }
    for (const key of Object.keys(data.glossary || {})) {
      items.push({ text: key, rate: RATE_NORMAL, slot: 'audio', obj: data.glossary[key] })
    }
    const jobs = []
    let cached = 0
    for (const item of items) {
      const name = crypto.createHash('sha1').update(`${voice}|${item.rate}|${item.text}`).digest('hex').slice(0, 12) + '.m4a'
      item.rel = `${data.lang}/tts/${name}`
      item.abs = path.join(MEDIA_DIR, data.lang, 'tts', name)
      if (fs.existsSync(item.abs) && !force) {
        item.obj[item.slot] = item.rel
        cached++
      } else {
        item.wav = path.join(tmpDir, name.replace(/\.m4a$/, '.wav'))
        jobs.push({ text: item.text, voice, rate: item.rate, out: item.wav })
      }
    }
    if (jobs.length > 0) {
      fs.mkdirSync(tmpDir, { recursive: true })
      const jobsFile = path.join(tmpDir, `jobs-${process.pid}.json`)
      fs.writeFileSync(jobsFile, JSON.stringify(jobs), 'utf8')
      try {
        runPowerShell(['-Jobs', jobsFile])
        for (const item of items.filter((i) => i.wav)) {
          fs.mkdirSync(path.dirname(item.abs), { recursive: true })
          runFfmpeg(['-v', 'error', '-y', '-i', item.wav, '-ac', '1', '-c:a', 'aac', '-b:a', BITRATE,
            '-map_metadata', '-1', '-movflags', '+faststart', item.abs])
          fs.unlinkSync(item.wav)
          item.obj[item.slot] = item.rel
        }
      } finally {
        fs.rmSync(jobsFile, { force: true })
      }
    }
    fs.writeFileSync(story.file, JSON.stringify(data, null, 4) + '\n', 'utf8')
    console.log(`${courseId}/${data.id}: glos ${voice}, nowe ${jobs.length}, z pamieci ${cached}`)
  }
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  const force = rest.includes('--force')
  const kurs = rest.find((a) => a !== '--force')
  if (cmd === 'voices') listVoices().forEach((line) => console.log(line))
  else if (cmd === 'check') process.exitCode = checkAll(kurs).total > 0 ? 1 : 0
  else if (cmd === 'stories') cmdStories(kurs, force)
  else {
    console.log('Uzycie: node tools/tts.js voices | check [kurs] | stories [kurs] [--force]')
    process.exitCode = 1
  }
}

module.exports = { wordKey, words }

if (require.main === module) {
  try {
    main()
  } catch (e) {
    console.log('[BLAD] ' + e.message)
    process.exitCode = 1
  }
}
