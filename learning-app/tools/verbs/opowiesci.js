/**
 * Czasowniki w opowiesciach: ktore slowo slowniczka jest forma ktorego czasownika (przycisk odmiany w dymku).
 * Kandydatow znajduje program po formach z formy.json, wybiera delegate na podstawie zdan. Wynik: opowiesci.json
 * (ID opowiesci -> slowo -> ID czasownika), przepisywany do pola `verb` slowniczkow we wszystkich kursach.
 */
const fs = require('fs')
const path = require('path')
const { parseAnswer } = require('../delegate')
const { wordKey } = require('../tts')
const { EN_IRREGULAR } = require('./morph')

const CONTENT = path.join(__dirname, '..', '..', 'backend', 'src', 'main', 'resources', 'content')
const LEVELS = ['A1', 'A2', 'B1', 'B1.1', 'B2', 'B2.1', 'B2.2']
const PER_JOB = 3
const WAVE = 60
const ROUNDS = 3

/** Czasowniki jezyka bez powtorzen bezokolicznika - te same, ktore pokazuje lista kursu (VerbCatalog.pair). */
function uniqueVerbs(verbs, lang) {
  const seen = new Map()
  const ordered = verbs.filter((v) => v[lang]).sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))
  for (const v of ordered) if (!seen.has(v.titles[lang].toLowerCase())) seen.set(v.titles[lang].toLowerCase(), v)
  return [...seen.values()]
}

/** Slowo -> czasowniki, ktorych prosta forma tak wyglada (bez czasow zlozonych: "have", "will" sa w kazdym). */
function formIndex(verbs, lang, forms) {
  const index = new Map()
  for (const v of uniqueVerbs(verbs, lang)) {
    const { head } = v[lang]
    const table = v.formsEn && lang === 'en' ? v.formsEn : forms[lang][head] ?? EN_IRREGULAR[head]
    if (!table) continue
    const words = new Set([head, ...Object.values(table).flat().filter(Boolean)])
    if (lang === 'fr') for (const pp of [table.pp]) ['e', 's', 'es'].forEach((end) => words.add(pp + end))
    for (const w of words) index.set(w, [...(index.get(w) ?? []), v])
  }
  return index
}

/** Zaimek doklejony do slowa: "j'ai" -> "ai", "levantarse" -> "levantar", "dime" zostaje. */
function lookup(index, lang, word) {
  if (index.has(word)) return index.get(word)
  if (lang === 'fr') return index.get(word.replace(/^(j|l|m|t|s|d|n|c|qu)'/, '')) ?? []
  if (lang === 'es') {
    const bare = word.replace(/(?<=([aeií]r|ndo))(me|te|se|nos|os|lo|la|le|los|las|les)+$/, '')
    return index.get(bare) ?? index.get(bare.replace('ándo', 'ando').replace('éndo', 'endo')) ?? []
  }
  return []
}

/** Jezyk zrodlowy kursu, z ktorego jest plik opowiesci. */
const sourceOf = (file) => JSON.parse(fs.readFileSync(path.join(path.dirname(file), '..', 'course.json'), 'utf8')).sourceLang ?? 'pl'

/** Opowiesci wszystkich kursow: ID -> { lang, text, files: [sciezka] } (ta sama opowiesc w kilku kursach). */
function loadStories() {
  const stories = new Map()
  for (const course of JSON.parse(fs.readFileSync(path.join(CONTENT, 'index.json'), 'utf8')).courses) {
    const dir = path.join(CONTENT, course, 'stories')
    if (!fs.existsSync(dir)) continue
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir, name)
      const data = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (!stories.has(data.id)) stories.set(data.id, { id: data.id, lang: data.lang, text: data.sentences.map((s) => s.text).join(' '), files: [] })
      stories.get(data.id).files.push(file)
    }
  }
  return [...stories.values()]
}

function annotate(verbs, forms, saved, send, flush) {
  const index = Object.fromEntries(['en', 'es', 'fr'].map((l) => [l, formIndex(verbs, l, forms)]))
  const describe = (v, lang) => `${v.titles[lang]} = ${v.pl}`
  const stories = loadStories().map((s) => {
    const words = [...new Set(s.text.split(/\s+/).map(wordKey).filter(Boolean))]
    const candidates = Object.fromEntries(words.map((w) => [w, lookup(index[s.lang], s.lang, w)]).filter(([, list]) => list.length)
      .map(([w, list]) => [w, Object.fromEntries(list.map((v) => [v.id, describe(v, s.lang)]))]))
    return { ...s, candidates }
  })
  for (let round = 1; round <= ROUNDS; round++) {
    const open = stories.filter((s) => !saved[s.id])
    if (!open.length) break
    const jobs = []
    for (let i = 0; i < open.length; i += PER_JOB) {
      const part = open.slice(i, i + PER_JOB)
      jobs.push({ name: `o${round}_${i}`, part, task: JSON.stringify(part.map(({ id, text, candidates }) => ({ id, text, candidates }))) })
    }
    console.log(`Opowiesci, runda ${round}: ${open.length}, zlecen ${jobs.length}`)
    for (let i = 0; i < jobs.length; i += WAVE) {
      const wave = jobs.slice(i, i + WAVE)
      const texts = send('opowiesci', wave.map(({ name, task }) => ({ name, task })))
      for (const { name, part } of wave) {
        const data = parseAnswer(texts.get(name) || '') || {}
        for (const { id, candidates } of part) {
          const answer = data[id]
          if (!answer || Object.keys(candidates).some((w) => answer[w] === undefined)) continue
          saved[id] = Object.fromEntries(Object.entries(candidates).filter(([w, ids]) => answer[w] && ids[answer[w]]).map(([w]) => [w, answer[w]]))
        }
      }
      flush()
    }
  }
  return stories.filter((s) => !saved[s.id]).length
}

/** Warianty tlumaczenia z dymka: "se levanta (se lever – levantarse)" -> ["se levanta", "se lever", "levantarse"]. */
const glossOptions = (t) => t.toLowerCase().split(/[(),;/–—]|\s-\s/).map((s) => s.replace(/^to /, '').trim()).filter(Boolean)

// przed czasownikiem nie stoja, wiec slowo po nich jest rzeczownikiem ("un viaje", "my work"); bez "la", "les" - to tez zaimki
const DETERMINERS = {
  en: 'the a an my your his its our their this no some',
  es: 'el un una del al mi mis tu su sus este esta ese esa',
  fr: 'un une des du au aux mon ma mes ton ta tes son sa ses ce cet cette votre notre',
}

/** Slowa, ktore choc raz stoja w opowiesci po przedimku albo zaimku dzierzawczym. */
function nouns(text, lang) {
  const before = new Set(DETERMINERS[lang].split(' '))
  const words = text.split(/\s+/).map(wordKey)
  return new Set(words.filter((w, i) => i && before.has(words[i - 1])))
}

/** Wszystkie formy czasownika w jezyku tlumaczenia, bez zaimkow: "yo|tengo" -> "tengo", "robił / robiła" -> oba. */
function formsOf({ verb, forms }, lang) {
  const all = Object.values(forms[lang] ?? {}).flat().filter(Boolean).flatMap((f) => f.split('|').pop().split(' / '))
  return new Set([...all, ...(lang === 'pl' ? verb.pl : verb.titles[lang] ?? '').split(/[,/(]/)].map((f) => f.toLowerCase().replace(/^to /, '').trim()).filter(Boolean))
}

/**
 * Czasowniki opowiesci bez odpowiedzi delegate, bez zlecania: forma musi pasowac do odmiany, a tlumaczenie z dymka do
 * odmiany odpowiednika (innego niz samo slowo: "entre" to po hiszpansku i francusku takze "miedzy"). Przy kilku pasujacych wygrywa zgodny w najwiekszej liczbie kursow; remis = slowo bez przycisku.
 * items z conjugated(); wynik jak opowiesci.json.
 */
function guess(verbs, forms, items, stories) {
  const index = Object.fromEntries(['en', 'es', 'fr'].map((l) => [l, formIndex(verbs, l, forms)]))
  const byId = new Map(items.map((i) => [i.verb.id, i]))
  const cache = new Map()
  const known = (id, lang) => {
    const key = `${id} ${lang}`
    if (!cache.has(key)) cache.set(key, byId.has(id) ? formsOf(byId.get(id), lang) : new Set())
    return cache.get(key)
  }
  const found = {}
  for (const { id, lang, text, files } of stories) {
    const skip = nouns(text, lang)
    const votes = {} // slowo -> { ID czasownika: liczba kursow }
    for (const file of files) {
      const { glossary } = JSON.parse(fs.readFileSync(file, 'utf8'))
      const source = sourceOf(file)
      for (const [word, gloss] of Object.entries(glossary)) {
        if (skip.has(word)) continue
        const options = glossOptions(gloss.t).filter((o) => o !== word)
        for (const v of lookup(index[lang], lang, word)) {
          if (!options.some((o) => known(v.id, source).has(o))) continue
          votes[word] ??= {}
          votes[word][v.id] = (votes[word][v.id] ?? 0) + 1
        }
      }
    }
    found[id] = Object.fromEntries(Object.entries(votes).map(([word, ids]) => [word, Object.entries(ids).sort((a, b) => b[1] - a[1])])
      .filter(([, list]) => list.length === 1 || list[0][1] > list[1][1]).map(([word, list]) => [word, list[0][0]]))
  }
  return found
}

/** Najczestsze tlumaczenia slow w dymkach opowiesci: jezyk -> slowo -> { jezyk zrodlowy: tlumaczenie }. */
function storyGlossary() {
  const counts = {}
  for (const { lang, files } of loadStories()) {
    for (const file of files) {
      const source = sourceOf(file)
      for (const [word, { t }] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).glossary)) {
        const of = (((counts[lang] ??= {})[word] ??= {})[source] ??= {})
        of[t] = (of[t] ?? 0) + 1
      }
    }
  }
  // "avons décidé – postanowiliśmy" pasuje tylko do zdania, z ktorego pochodzi
  const best = (of) => Object.entries(of).sort((a, b) => a[0].includes(' – ') - b[0].includes(' – ') || b[1] - a[1])[0][0]
  for (const words of Object.values(counts)) {
    for (const of of Object.values(words)) for (const source of Object.keys(of)) of[source] = best(of[source])
  }
  return counts
}

/** Przepisuje opowiesci.json do slowniczkow plikow opowiesci (pole verb); zwraca liczbe zmienionych plikow. */
function applyToStories(saved) {
  let changed = 0
  for (const { id, files } of loadStories()) {
    if (!saved[id]) continue
    for (const file of files) {
      const before = fs.readFileSync(file, 'utf8')
      const data = JSON.parse(before)
      for (const [word, gloss] of Object.entries(data.glossary)) {
        if (saved[id][word]) gloss.verb = saved[id][word]
        else delete gloss.verb
      }
      const after = JSON.stringify(data, null, 4) + '\n'
      if (after !== before) { fs.writeFileSync(file, after, 'utf8'); changed++ }
    }
  }
  return changed
}

module.exports = { annotate, applyToStories, formIndex, formsOf, glossOptions, guess, loadStories, lookup, sourceOf, storyGlossary }
