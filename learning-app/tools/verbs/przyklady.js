/**
 * Zdania przykladowe czasownikow (przyklady.json: ID -> slot -> { pl, en, es, fr }) i slowniczek ich slow
 * (slowniczek.json: jezyk -> slowo -> tlumaczenia). Pisze je delegate; program sprawdza, czy w zdaniu jest
 * forma z tabeli odmiany w wymaganym czasie, i zleca ponownie tylko to, czego brakuje.
 */
const { parseAnswer } = require('../delegate')
const { wordKey } = require('../tts')
const { SLOTS } = require('./morph')
const { CHECKED, hasForm } = require('./formyczasow')

const LANGS = ['en', 'es', 'fr']
const PER_JOB = 3
const WAVE = 48 // zlecen w fali; po kazdej fali zapis
const ROUNDS = 3
const MAX_LENGTH = 140
/** Jezyki, na ktore tlumaczy sie slowa danego jezyka nauki (kursy: pl -> en/es/fr, es -> en/fr, fr -> en/es). */
const TARGETS = { en: ['pl', 'es', 'fr'], es: ['pl', 'fr'], fr: ['pl', 'es'] }
const WORDS_PER_JOB = 50

const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))
const languages = (verb) => ['pl', ...LANGS.filter((l) => verb[l])]
/** Sloty do napisania: czas bez zadnej sprawdzanej formy w jezykach czasownika pomijamy. */
const slotsOf = (verb, forms) => SLOTS.filter((s) => LANGS.some((l) => forms[l]?.[s] && CHECKED[l].includes(s)))

// "mieliśmyby" zamiast "mielibyśmy" - czesta pomylka modelu
const PL_TYPO = /(śmy|ście|ł[ea][mś])by(?!\p{L})/iu

// usterki modelu: znaki spoza alfabetu lacinskiego, sklejone slowa, brak odstepu po przecinku
const garbled = (text) => /[^\p{Script=Latin}\p{P}\p{N}\s$€£+=°]/u.test(text) || /\p{L}{26,}/u.test(text) || /\p{L}[,;:!?]\p{L}/u.test(text)

/** Bledy zdania w jednym slocie: brak jezyka, dlugosc, brak wymaganej formy. */
function problems(verb, forms, slot, sentence) {
  const bad = []
  for (const lang of languages(verb)) {
    const text = sentence?.[lang]
    if (typeof text !== 'string' || !text.trim() || text.length > MAX_LENGTH || /"/.test(text)) bad.push(`${lang}: tekst`)
    else if (garbled(text)) bad.push(`${lang}: usterka zapisu`)
    else if (lang === 'pl' && PL_TYPO.test(text)) bad.push('pl: literowka')
    else if (lang !== 'pl' && CHECKED[lang].includes(slot) && forms[lang][slot] && !hasForm(text, forms[lang][slot])) bad.push(`${lang}: brak formy`)
  }
  return bad
}

const bare = (forms) => [...new Set(forms.filter(Boolean).map((f) => f.split('|').pop()))]

function order(verb, forms, missing, traits, again) {
  const item = { id: verb.id, level: verb.level, pl: verb.pl, en: verb.hint, es: verb.es?.full ?? '-', fr: verb.fr?.full ?? '-', persons: traits.persons, stative: traits.stative }
  if (!again) return item
  return {
    ...item,
    tylko: missing,
    wymagane: Object.fromEntries(missing.map((s) => [s, Object.fromEntries(LANGS
      .filter((l) => forms[l]?.[s] && CHECKED[l].includes(s)).map((l) => [l, bare(forms[l][s])]))])),
  }
}

/** items: [{ verb, forms, traits }]; saved - obiekt przykladow (uzupelniany), flush - zapis. */
function writeExamples(items, saved, send, flush) {
  const missing = ({ verb, forms }) => slotsOf(verb, forms).filter((s) => !saved[verb.id]?.[s])
  for (let round = 1; round <= ROUNDS; round++) {
    const open = items.filter((it) => missing(it).length)
    if (!open.length) return
    const reasons = {}
    const jobs = chunks(open, PER_JOB).map((part, i) => ({
      name: `p${round}_${i}`, part, task: JSON.stringify(part.map((it) => order(it.verb, it.forms, missing(it), it.traits, Boolean(saved[it.verb.id])))),
    }))
    console.log(`Przyklady, runda ${round}: czasownikow ${open.length}, zlecen ${jobs.length}`)
    for (const wave of chunks(jobs, WAVE)) {
      const texts = send('przyklady', wave.map(({ name, task }) => ({ name, task })))
      for (const { name, part } of wave) {
        const data = parseAnswer(texts.get(name) || '') || {}
        for (const { verb, forms } of part) {
          if (!data[verb.id]) continue
          const entry = (saved[verb.id] = saved[verb.id] || {})
          for (const slot of slotsOf(verb, forms)) {
            if (entry[slot] || !data[verb.id][slot]) continue
            const bad = problems(verb, forms, slot, data[verb.id][slot])
            bad.forEach((b) => { reasons[`${slot} ${b}`] = (reasons[`${slot} ${b}`] || 0) + 1 })
            if (!bad.length) entry[slot] = Object.fromEntries(languages(verb).map((l) => [l, data[verb.id][slot][l].trim()]))
          }
        }
      }
      flush()
      console.log(`  kompletnych ${items.filter((it) => !missing(it).length).length}/${items.length}`)
    }
    const top = Object.entries(reasons).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} ×${n}`)
    if (top.length) console.log(`  odrzucone zdania: ${top.join(', ')}`)
  }
}

const CHECKS_PER_JOB = 4

/**
 * Korekta jezykowa gotowych przykladow: delegate zwraca tylko poprawki, a przyjete sa te, po ktorych zdanie nadal
 * ma wymagana forme. checked - { ID: liczba poprawek } juz sprawdzonych czasownikow.
 */
function reviewExamples(items, saved, checked, send, flush) {
  const open = items.filter(({ verb }) => saved[verb.id] && checked[verb.id] === undefined)
  const jobs = chunks(open, CHECKS_PER_JOB).map((part, i) => ({
    name: `k${i}`, part, task: JSON.stringify(part.map(({ verb, forms, traits }) => {
      const { id, pl, en, es, fr, wymagane } = order(verb, forms, Object.keys(saved[verb.id]), traits, true)
      return { id, pl, en, es, fr, zdania: saved[id], wymagane }
    })),
  }))
  console.log(`Korekta: czasownikow ${open.length}, zlecen ${jobs.length}`)
  let fixed = 0
  let refused = 0
  for (const wave of chunks(jobs, WAVE)) {
    const texts = send('korekta', wave.map(({ name, task }) => ({ name, task })))
    for (const { name, part } of wave) {
      const data = parseAnswer(texts.get(name) || '')
      for (const { verb, forms } of data ? part : []) {
        if (!data[verb.id]) continue
        checked[verb.id] = 0
        for (const [slot, changes] of Object.entries(data[verb.id])) {
          const before = saved[verb.id][slot]
          if (!before || !changes) continue
          const after = Object.fromEntries(Object.entries(before).map(([l, t]) => [l, typeof changes[l] === 'string' ? changes[l].trim() : t]))
          if (JSON.stringify(after) === JSON.stringify(before)) continue
          if (problems(verb, forms, slot, after).length) { refused++; continue }
          saved[verb.id][slot] = after
          checked[verb.id]++
          fixed++
        }
      }
    }
    flush()
  }
  console.log(`  poprawionych zdan ${fixed}, poprawek odrzuconych ${refused}`)
}

/** Slowa zdan przykladowych: jezyk -> Map slowo -> zdanie. */
function exampleWords(saved) {
  const found = Object.fromEntries(LANGS.map((l) => [l, new Map()]))
  for (const slots of Object.values(saved)) {
    for (const sentence of Object.values(slots)) {
      for (const lang of LANGS) {
        for (const token of (sentence[lang] || '').split(/\s+/)) {
          const key = wordKey(token)
          if (key && !/^\d+$/.test(key) && !found[lang].has(key)) found[lang].set(key, sentence[lang])
        }
      }
    }
  }
  return found
}

function writeGlossary(saved, glossary, send, flush) {
  const words = exampleWords(saved)
  for (let round = 1; round <= ROUNDS; round++) {
    const jobs = LANGS.flatMap((lang) => {
      const open = [...words[lang]].filter(([w]) => !TARGETS[lang].every((t) => glossary[lang]?.[w]?.[t]))
      return chunks(open, WORDS_PER_JOB).map((part, i) => ({
        name: `s${round}_${lang}_${i}`, lang, part, task: JSON.stringify({ lang, targets: TARGETS[lang], words: Object.fromEntries(part) }),
      }))
    })
    if (!jobs.length) return
    console.log(`Slowniczek, runda ${round}: zlecen ${jobs.length}`)
    for (const wave of chunks(jobs, WAVE)) {
      const texts = send('slowniczek', wave.map(({ name, task }) => ({ name, task })))
      for (const { name, lang, part } of wave) {
        const data = parseAnswer(texts.get(name) || '') || {}
        glossary[lang] = glossary[lang] || {}
        for (const [word] of part) {
          const t = data[word]
          if (TARGETS[lang].every((l) => typeof t?.[l] === 'string' && t[l].trim() && t[l].length <= 70)) glossary[lang][word] = Object.fromEntries(TARGETS[lang].map((l) => [l, t[l].trim()]))
        }
      }
      flush()
    }
  }
}

module.exports = { TARGETS, exampleWords, problems, reviewExamples, slotsOf, writeExamples, writeGlossary }
