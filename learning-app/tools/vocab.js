/**
 * Narzedzie CLI do budowania i sprawdzania zestawow slownictwa (pojecia w wielu jezykach + audio).
 * Zrodlo: tools/vocab/<set>.txt (tabela pojec) + media/<jezyk>/<set>/index.json (manifesty z audio.js build).
 * Wynik: backend/src/main/resources/content/vocab/<set>.json - z niego backend buduje talie dla par jezykow.
 *
 * Uzycie:
 *   node tools/vocab.js build <set>   - buduje <set>.json, np. build slownictwo_1
 *   node tools/vocab.js check         - sprawdza zbudowane pliki (ID, kategorie, pliki audio)
 */
const fs = require('fs')
const path = require('path')

const SRC_DIR = path.join(__dirname, 'vocab')
const MEDIA_DIR = path.join(__dirname, '..', 'media')
const OUT_DIR = path.join(__dirname, '..', 'backend', 'src', 'main', 'resources', 'content', 'vocab')

const LANGS = ['pl', 'en', 'es', 'fr']
const AUDIO_LANGS = ['es', 'fr']
const SET_PREFIX = { slownictwo_1: 's1' }

function prefixFor(set) {
  return SET_PREFIX[set] || set.replace(/[^a-zA-Z0-9]/g, '')
}

// Manifest audio jako mapa num -> wpis; null gdy brak pliku
function loadManifest(lang, set) {
  const file = path.join(MEDIA_DIR, lang, set, 'index.json')
  if (!fs.existsSync(file)) return null
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
  return new Map((manifest.items || []).map((item) => [item.num, item]))
}

// Kategorie i pojecia z numerami linii; pojecie dostaje kategorie z ostatniego naglowka.
// "!es 348 931" - nagrania celowo nieuzyte (duplikat slowa nagranego w innej kategorii).
function parseSource(set) {
  const file = path.join(SRC_DIR, `${set}.txt`)
  if (!fs.existsSync(file)) throw new Error(`Brak pliku zrodlowego: ${file}`)
  const categories = []
  const concepts = []
  const unused = []
  let current = null
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
    const raw = line.trim()
    if (!raw || raw.startsWith('//')) return
    if (raw.startsWith('!')) {
      const [lang, ...nums] = raw.slice(1).replace(/\/\/.*$/, '').trim().split(/\s+/)
      nums.forEach((num) => unused.push({ line: i + 1, lang, num }))
      return
    }
    const fields = raw.split('|').map((s) => s.trim())
    if (raw.startsWith('#')) {
      current = { line: i + 1, id: fields[0].slice(1), names: { pl: fields[1] || '', en: fields[2] || '', es: fields[3] || '', fr: fields[4] || '' } }
      categories.push(current)
    } else {
      concepts.push({ line: i + 1, category: current, fields })
    }
  })
  return { categories, concepts, unused }
}

function build(set) {
  const errors = []
  const err = (line, msg) => errors.push(line ? `[BLAD] linia ${line}: ${msg}` : `[BLAD] ${msg}`)
  const { categories, concepts, unused } = parseSource(set)

  const manifests = new Map()
  for (const lang of AUDIO_LANGS) {
    const manifest = loadManifest(lang, set)
    manifests.set(lang, manifest)
    if (!manifest) err(0, `brak manifestu audio ${lang}/${set} - uruchom: node tools/audio.js build <katalog z mp3> --lang ${lang} --set ${set}`)
  }

  const usedNum = new Map(AUDIO_LANGS.map((lang) => [lang, new Map()]))
  const conceptIds = new Map()
  const outConcepts = []
  let crossCategory = 0
  for (const u of unused) {
    const num4 = u.num.padStart(4, '0')
    if (!AUDIO_LANGS.includes(u.lang) || !/^\d+$/.test(u.num)) err(u.line, `zla dyrektywa nieuzytego nagrania: !${u.lang} ${u.num}`)
    else if (!manifests.get(u.lang)?.has(num4)) err(u.line, `brak nagrania ${u.lang} ${num4} w manifescie`)
    else usedNum.get(u.lang).set(num4, u.line)
  }

  for (const c of concepts) {
    if (c.fields.length !== 4) {
      err(c.line, `oczekiwano 4 pol, jest ${c.fields.length}`)
      continue
    }
    if (!c.category) {
      err(c.line, 'pojecie przed pierwsza kategoria')
      continue
    }
    const [pl, en] = c.fields
    if (!pl) err(c.line, 'puste pole pl')
    if (!en) err(c.line, 'puste pole en')

    const text = { pl, en }
    const audio = {}
    const nums = {}
    AUDIO_LANGS.forEach((lang, idx) => {
      const field = c.fields[2 + idx]
      if (!field || field === '-') return
      if (field.startsWith('+')) {
        text[lang] = field.slice(1).trim()
        return
      }
      const m = field.match(/^(\d+)(?:=(.+))?$/)
      if (!m) {
        err(c.line, `zle pole ${lang}: "${field}"`)
        return
      }
      const num4 = m[1].padStart(4, '0')
      const seen = usedNum.get(lang)
      if (seen.has(num4)) {
        err(c.line, `nagranie ${lang} ${num4} uzyte drugi raz (pierwszy raz linia ${seen.get(num4)})`)
        return
      }
      seen.set(num4, c.line)
      const item = manifests.get(lang)?.get(num4)
      if (!item) {
        err(c.line, `brak nagrania ${lang} ${num4} w manifescie`)
        return
      }
      // scalone pojecie moze miec nagranie z innej kategorii (to samo slowo nagrane w dwoch zestawach)
      if (item.category !== c.category.id) crossCategory++
      text[lang] = m[2] !== undefined ? m[2].trim() : item.text
      audio[lang] = `${lang}/${set}/${item.file}`
      nums[lang] = num4
    })

    const audioLang = AUDIO_LANGS.find((l) => nums[l])
    if (!audioLang) {
      err(c.line, 'pojecie bez zadnego nagrania (ID pochodzi od nagrania)')
      continue
    }
    const id = `${prefixFor(set)}${audioLang[0]}${nums[audioLang]}`
    if (conceptIds.has(id)) err(c.line, `duplikat ID pojecia ${id} (pierwszy raz linia ${conceptIds.get(id)})`)
    conceptIds.set(id, c.line)
    const concept = { id, category: c.category.id, text }
    if (Object.keys(audio).length > 0) concept.audio = audio
    outConcepts.push(concept)
  }

  // kazde nagranie z manifestow musi byc uzyte dokladnie raz
  for (const lang of AUDIO_LANGS) {
    for (const [num, item] of manifests.get(lang) ?? []) {
      if (!usedNum.get(lang).has(num)) errors.push(`[BRAK] ${lang} ${num} ${item.text}`)
    }
  }

  if (errors.length > 0) {
    errors.forEach((e) => console.log(e))
    console.log(`Problemow: ${errors.length} - plik nie zostal zapisany`)
    process.exitCode = 1
    return
  }

  const out = {
    id: set,
    languages: LANGS,
    audioLanguages: AUDIO_LANGS.filter((lang) => manifests.get(lang)),
    categories: categories.map((c) => ({ id: c.id, names: c.names })),
    concepts: outConcepts,
  }
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const outFile = path.join(OUT_DIR, `${set}.json`)
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n')

  const count = (pred) => AUDIO_LANGS.map((lang) => `${lang} ${outConcepts.filter((c) => pred(c, lang)).length}`).join(', ')
  console.log(`[${set}] kategorie: ${out.categories.length} | pojecia: ${outConcepts.length}`
    + ` | nagrania: ${count((c, l) => c.audio?.[l])}`
    + ` | wygenerowane teksty: ${count((c, l) => c.text[l] && !c.audio?.[l])}`
    + ` | nieuzyte nagrania: ${unused.length} | nagrania z innej kategorii: ${crossCategory}`
    + ` -> ${path.relative(process.cwd(), outFile)}`)
}

function check() {
  let issues = 0
  const files = fs.existsSync(OUT_DIR) ? fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.json')).sort() : []
  for (const f of files) {
    let data
    try {
      data = JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8'))
    } catch (e) {
      console.log(`[BLAD JSON] ${f}: ${e.message}`)
      issues++
      continue
    }
    const categoryIds = new Set((data.categories || []).map((c) => c.id))
    const ids = new Set()
    let missingAudio = 0
    for (const c of data.concepts || []) {
      if (ids.has(c.id)) {
        console.log(`[DUP ID] ${f}: ${c.id}`)
        issues++
      }
      ids.add(c.id)
      if (!c.text?.pl || !c.text?.en) {
        console.log(`[BRAK PL/EN] ${f}: ${c.id}`)
        issues++
      }
      if (!categoryIds.has(c.category)) {
        console.log(`[BRAK KATEGORII] ${f}: ${c.id} -> ${c.category}`)
        issues++
      }
      // media nie sa w gicie - brak pliku to tylko ostrzezenie
      missingAudio += Object.values(c.audio || {}).filter((p) => !fs.existsSync(path.join(MEDIA_DIR, p))).length
    }
    console.log(`${f}: ${(data.concepts || []).length} pojec | brak plikow audio: ${missingAudio}${missingAudio ? ' (ostrzezenie: uruchom audio.js build)' : ''}`)
  }
  console.log(issues === 0 ? 'OK - brak problemow' : `Problemow: ${issues}`)
  process.exitCode = issues === 0 ? 0 : 1
}

function main() {
  const [cmd, arg] = process.argv.slice(2)
  if (cmd === 'build' && arg) build(arg)
  else if (cmd === 'check') check()
  else {
    console.log('Uzycie: node tools/vocab.js <build <set>|check>   (np. build slownictwo_1)')
    process.exitCode = 1
  }
}

main()
