/**
 * Lista czasownikow z tabeli slownictwa (tools/vocab/slownictwo_1.txt) rozlozona na czesci do odmiany:
 * glowny czasownik (head), reszta zwrotu (rest), zwrotnosc. Wyjatki: poprawki.json (ID -> jezyk -> tekst bezokolicznika,
 * "-" = jezyk bez tego czasownika,
 * pl = inne polskie znaczenie, persons = osoby inne niz w polski.json, avoir = passe compose z avoir mimo czasownika ruchu,
 * formsEn = formy angielskie inne niz w formy.json ("lie" jako klamac), null = pojecie pomijane, np. "to the hour").
 */
const fs = require('fs')
const path = require('path')

const TABLE = path.join(__dirname, '..', 'vocab', 'slownictwo_1.txt')
const FIXES = path.join(__dirname, 'poprawki.json')
const CAN = 's1e0984' // "can" - jedyny czasownik tabeli bez "to"
const LANGS = ['en', 'es', 'fr']
// przyimek na koncu nalezy do rzadu czasownika ("darse cuenta de") - w odmianie go nie ma, zostaje przy bezokoliczniku
const TRAILING = { en: /\s+(of|from|with|on|at|to)$/, es: /\s+(de|a|en|con|por)$/, fr: /\s+(de|à|sur|en|avec|dans)$/ }
const KEEP_TRAILING = /^(have to|be able to)$/

const firstOption = (text) => text.replace(/\([^)]*\)/g, ' ').split(/[,/]/)[0].replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim()

/** Tekst na liscie: pierwszy wariant z dopiskiem ("to turn (an age)"). */
const titleOption = (text) => text.replace(/[’`]/g, "'").match(/^(?:\([^)]*\)|[^,/(])*/)[0].replace(/\s+/g, ' ').trim()

const PARSE = {
  en(text) {
    const inf = text.replace(/^to /, '')
    const [head, ...rest] = inf.split(' ')
    return { inf, head, rest: rest.join(' ') }
  },
  es(text) {
    const negative = /^no /.test(text)
    const [first, ...rest] = text.replace(/^no /, '').split(' ')
    const reflexive = /[aeií]rse$/.test(first)
    return { inf: text, head: reflexive ? first.slice(0, -2) : first, rest: rest.join(' '), reflexive, negative }
  },
  fr(text) {
    const reflexive = /^(se |s')/.test(text)
    const clitic = /^l'(?=\S+(er|ir|re)\b)/.test(text) ? "l'" : ''
    const [head, ...rest] = text.replace(/^(se |s'|l')/, '').split(' ')
    return { inf: text, head, rest: rest.join(' '), reflexive, clitic }
  },
}
const INFINITIVE = { en: /^[a-z]+$/, es: /^\S*(ar|er|ir|ír)$/, fr: /^\S+(er|ir|re|ïr)$/ }

function parse(lang, text) {
  if (!text || text === '-') return null
  const base = KEEP_TRAILING.test(text.replace(/^to /, '')) ? text : text.replace(TRAILING[lang], '')
  const v = PARSE[lang](base)
  if (!INFINITIVE[lang].test(v.head)) return { error: `${lang}: "${text}" - to nie bezokolicznik` }
  return { ...v, full: text }
}

/** [{ id, level, pl, en, es, fr }]: jezyki rozlozone przez parse albo null; bledy w errors. */
function loadVerbs() {
  const fixes = fs.existsSync(FIXES) ? JSON.parse(fs.readFileSync(FIXES, 'utf8')) : {}
  const verbs = []
  const errors = []
  for (const line of fs.readFileSync(TABLE, 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith('#') || line.startsWith('//')) continue
    const [id, pl, en, es, fr, level] = line.split('|')
    if (!(en.startsWith('to ') || id === CAN) || fixes[id] === null) continue
    const { formsEn, persons, avoir, pl: ownPl } = fixes[id] ?? {}
    const verb = { id, level, pl: ownPl ?? pl, hint: en, titles: {}, formsEn, persons, avoir }
    for (const [i, lang] of LANGS.entries()) {
      const v = parse(lang, fixes[id]?.[lang] ?? firstOption([en, es, fr][i]))
      if (v?.error) errors.push(`${id} (${pl}) ${v.error}`)
      verb[lang] = v?.error ? null : v
      if (verb[lang]) verb.titles[lang] = fixes[id]?.[lang] ?? titleOption([en, es, fr][i])
    }
    verbs.push(verb)
  }
  return { verbs, errors }
}

module.exports = { LANGS, loadVerbs }
