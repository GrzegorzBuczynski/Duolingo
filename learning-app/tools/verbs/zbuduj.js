/**
 * Tresc trybu Czasowniki dla aplikacji (content/verbs): index.json (lista), tenses.json (nazwy czasow)
 * i items/<ID>.json (odmiana, przyklady, slowniczek, nagrania) - ladowany dopiero po wejsciu w czasownik.
 */
const fs = require('fs')
const path = require('path')
const { wordKey } = require('../tts')
const { LANGS } = require('./lista')
const { tenses } = require('./czasy')
const { SLOTS } = require('./morph')
const { hasForm } = require('./formyczasow')
const { TARGETS, slotsOf } = require('./przyklady')
const { storyExamples, verbSentences } = require('./zopowiesci')

const OUT = path.join(__dirname, '..', '..', 'backend', 'src', 'main', 'resources', 'content', 'verbs')
const ITEMS = path.join(OUT, 'items')
const PAGES = 3 // przykladow na czas (strony ramki z przykladami)
const LEVELS = ['A1', 'A2', 'B1', 'B2']
const RELATED = { en: { PAST: ['LIT'] }, es: { PAST: ['LIT'] }, fr: { PAST: ['PERF'], PRES: ['CONT'] } }
// B1.1, B2.1, B2.2 to nadmiar slow poziomu - na liscie czasownikow nie rozroznia sie ich
const baseLevel = (level) => level.split('.')[0]

/** Tekst do nagrania: "s'est levé(e)" -> "s'est levé", "washed himself/herself" -> "washed himself", "ai ... ans" -> "ai ans". */
const spoken = (form) => form.split('|').pop().replace(/\([^)]*\)/g, '').replace(/\/\S+/g, '').replace(/\.\.\./g, '').replace(/\s+/g, ' ').trim()

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const writeJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n', 'utf8')
const itemFile = (id) => path.join(ITEMS, `${id}.json`)

/** Nagrania z poprzedniej wersji pliku (tekst -> sciezka); brakujace dopisuje tools/tts.js verbs. */
const oldAudio = (id) => (fs.existsSync(itemFile(id)) ? readJson(itemFile(id)).audio ?? {} : {})

/** Wszystkie zdania pliku w jezyku: wspolne dla jezykow (examples) i dodatkowe (more). */
const sentencesOf = (item, lang) => [...Object.values(item.examples), ...Object.values(item.more?.[lang] ?? {}).flat()]

/**
 * Dalsze strony przykladow: slot -> zdania. Najpierw zdania znaczen, ktorych jezyk nie pokazuje osobno, jesli maja forme
 * tego czasu (fr: PERF i CONT pod passe compose i present), potem zdania z opowiesci.
 */
function morePages(it, lang, shown, own, stories) {
  const slots = shown.map((t) => t.slot)
  const found = storyExamples(stories, it, lang, slots, TARGETS[lang], PAGES)
  const out = {}
  for (const slot of slots) {
    if (!it.forms[lang][slot]) continue
    const related = (RELATED[lang][slot] ?? []).map((s) => own[s]).filter((s) => s?.[lang] && hasForm(s[lang], it.forms[lang][slot]))
    const texts = new Set(own[slot] ? [own[slot][lang]] : [])
    const pages = [...related, ...(found[slot] ?? [])].filter((s) => !texts.has(s[lang]) && texts.add(s[lang]))
      .slice(0, PAGES - (own[slot] ? 1 : 0))
    if (pages.length) out[slot] = pages
  }
  return out
}

/** Teksty do nagrania: jezyk -> Map klucz w audio (forma, zdanie, slowo, bezokolicznik) -> wypowiadany tekst. */
function textsToRecord(item) {
  const out = {}
  for (const lang of LANGS.filter((l) => item.texts[l])) {
    const texts = new Map([[item.texts[lang], spoken(item.texts[lang])]])
    Object.values(item.forms[lang]).flat().filter(Boolean).forEach((f) => texts.set(f.split('|').pop(), spoken(f)))
    sentencesOf(item, lang).forEach((s) => s[lang] && texts.set(s[lang], s[lang]))
    Object.keys(item.glossary[lang] ?? {}).forEach((w) => texts.set(w, w))
    out[lang] = texts
  }
  return out
}

/**
 * items z conjugated(), examples, glossary -> pliki; zwraca liczby do raportu. Czasownik z odmiana niepotwierdzona
 * druga odpowiedzia ("raz") nie wchodzi; bez przykladow wchodzi - widok pokazuje wtedy sama odmiane.
 * fallback - tlumaczenia z dymkow opowiesci dla slow, ktorych nie ma w glossary.
 */
function build(items, examples, glossary, fallback = {}) {
  fs.mkdirSync(ITEMS, { recursive: true })
  const list = []
  const names = tenses()
  const stories = verbSentences()
  let gaps = 0
  for (const it of items) {
    const { verb, forms, traits } = it
    if (traits.raz) continue
    const own = examples[verb.id] ?? {}
    const langs = LANGS.filter((l) => forms[l])
    const missing = slotsOf(verb, forms).filter((s) => !own[s])
    if (missing.length) gaps++
    const texts = { pl: verb.pl, ...Object.fromEntries(langs.map((l) => [l, verb.titles[l]])) }
    const shown = {} // tylko czasy pokazywane w danym jezyku (polski - wszystkie, jest jezykiem zrodlowym)
    for (const lang of ['pl', ...langs]) shown[lang] = forms[lang]
    const item = { id: verb.id, level: baseLevel(verb.level), texts, forms: shown, examples: {}, more: {}, glossary: {} }
    for (const slot of SLOTS) if (own[slot]) item.examples[slot] = own[slot]
    for (const lang of langs) {
      item.more[lang] = morePages(it, lang, names[lang], item.examples, stories)
      const words = new Set(sentencesOf(item, lang).flatMap((s) => (s[lang] || '').split(/\s+/).map(wordKey)).filter(Boolean))
      item.glossary[lang] = Object.fromEntries([...words].sort().map((w) => [w, glossary[lang]?.[w] ?? fallback[lang]?.[w]]).filter(([, t]) => t))
    }
    const old = oldAudio(verb.id)
    const needed = textsToRecord(item)
    item.audio = Object.fromEntries(langs.map((l) => [l, Object.fromEntries([...needed[l].keys()].filter((t) => old[l]?.[t]).map((t) => [t, old[l][t]]))]))
    writeJson(itemFile(verb.id), item)
    list.push({ id: verb.id, level: item.level, ...texts })
  }
  list.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))
  fs.writeFileSync(path.join(OUT, 'index.json'), `{ "verbs": [\n${list.map((v) => ' ' + JSON.stringify(v)).join(',\n')}\n] }\n`, 'utf8')
  writeJson(path.join(OUT, 'tenses.json'), names)
  return { count: list.length, gaps }
}

/** Wszystkie pliki z lista tekstow do nagrania: [{ file, item, texts: { en: Map } }] (tools/tts.js verbs). */
function builtItems() {
  if (!fs.existsSync(path.join(OUT, 'index.json'))) return []
  return readJson(path.join(OUT, 'index.json')).verbs.map(({ id }) => {
    const item = readJson(itemFile(id))
    return { file: itemFile(id), item, texts: textsToRecord(item) }
  })
}

/** Bramka: kazdy pokazywany czas ma odmiane i tlumaczenie, kazde slowo przykladu ma dymek, kazdy tekst nagranie. */
function check() {
  const names = tenses()
  const count = { odmiana: 0, przyklad: 0, dymek: 0, nagranie: 0, plik: 0 }
  const media = path.join(__dirname, '..', '..', 'media')
  const samples = []
  const bad = (kind, text) => { count[kind]++; if (samples.length < 15) samples.push(`[BRAK] ${kind}: ${text}`) }
  const items = builtItems()
  for (const { item, texts } of items) {
    for (const lang of Object.keys(texts)) {
      for (const { slot } of names[lang]) {
        if (!item.forms[lang][slot]) continue
        if (!item.examples[slot] && !item.more[lang]?.[slot]) bad('przyklad', `${item.id} ${lang} ${slot}`)
        for (const source of TARGETS[lang]) {
          if (item.forms[source] && !item.forms[source][slot]) {
            if (slot !== 'CONT') bad('odmiana', `${item.id} ${lang}->${source} ${slot}`)
          }
        }
      }
      for (const s of sentencesOf(item, lang)) {
        for (const key of (s[lang] || '').split(/\s+/).map(wordKey).filter(Boolean)) if (!item.glossary[lang][key] && !/^\d+$/.test(key)) bad('dymek', `${item.id} ${lang} "${key}"`)
      }
      for (const text of texts[lang].keys()) {
        const audio = item.audio[lang]?.[text]
        if (!audio) bad('nagranie', `${item.id} ${lang} "${text}"`)
        else if (!fs.existsSync(path.join(media, audio))) bad('plik', audio)
      }
    }
  }
  samples.forEach((s) => console.log(s))
  console.log(`czasownikow ${items.length}; braki: ${Object.entries(count).map(([k, n]) => `${k} ${n}`).join(', ')}`)
  return Object.values(count).every((n) => n === 0)
}

module.exports = { build, builtItems, check, spoken, writeJson }
