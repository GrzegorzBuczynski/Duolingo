/**
 * Pisownia zdan przykladowych: slowa, ktorych program nie zna (UniMorph, odmiana czasownikow, tresc kursow), ocenia delegate.
 * Slowo jest bledne, gdy wskazaly je dwie niezalezne odpowiedzi. Wynik: pisownia.json { jezyk: { slowo: poprawka | null } }.
 */
const fs = require('fs')
const path = require('path')
const { ROOT, parseAnswer } = require('../delegate')

const CONTENT = path.join(ROOT, 'learning-app', 'backend', 'src', 'main', 'resources', 'content')
const UNIMORPH = { pl: 'pol', en: 'eng', es: 'spa', fr: 'fra' }
const LANGS = Object.keys(UNIMORPH)
const WORDS_PER_JOB = 250
// ruchome koncowki polskich czasownikow: "zrobiliby", "zrobilbym", "zebyscie"
const PL_ENDINGS = ['by', 'bym', 'byś', 'byśmy', 'byście', 'm', 'ś', 'śmy', 'ście']

const words = (text) => text.toLowerCase().match(/\p{L}+/gu) || []

function jsonFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const file = path.join(dir, e.name)
    if (e.isDirectory()) return e.name === 'verbs' ? [] : jsonFiles(file)
    return e.name.endsWith('.json') ? [file] : []
  })
}

/** Slowa pewne: { jezyk: Set }. */
function knownWords(items) {
  const known = Object.fromEntries(LANGS.map((l) => [l, new Set()]))
  const add = (lang, text) => words(text).forEach((w) => known[lang].add(w))
  for (const lang of LANGS) {
    const file = path.join(ROOT, 'data', 'zrodla', 'unimorph', UNIMORPH[lang])
    for (const line of fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n') : []) {
      const [lemma, form] = line.split('\t')
      if (form) add(lang, `${lemma} ${form}`)
    }
  }
  const visit = (node) => {
    if (!node || typeof node !== 'object') return
    for (const [key, value] of Object.entries(node)) {
      if (known[key] && typeof value === 'string') add(key, value)
      else visit(value)
    }
  }
  jsonFiles(CONTENT).forEach((file) => visit(JSON.parse(fs.readFileSync(file, 'utf8'))))
  for (const { forms } of items) {
    for (const lang of LANGS) Object.values(forms[lang] || {}).flat().filter((f) => typeof f === 'string').forEach((f) => add(lang, f))
  }
  return known
}

/** Nowe slowa ocenia delegate (dopisuje do judged), potem usuwa z saved zdania z bledami. Zwraca liste usunietych. */
function checkSpelling(items, saved, judged, send) {
  const known = knownWords(items)
  const fine = (lang, w) => known[lang].has(w) || (lang === 'pl' && PL_ENDINGS.some((s) => w.endsWith(s) && known.pl.has(w.slice(0, -s.length))))
  const jobs = []
  for (const lang of LANGS) {
    judged[lang] = judged[lang] || {}
    const all = new Set(Object.values(saved).flatMap((slots) => Object.values(slots)).flatMap((s) => words(s[lang] || '')))
    const open = [...all].filter((w) => !fine(lang, w) && judged[lang][w] === undefined).sort()
    for (let i = 0; i < open.length; i += WORDS_PER_JOB) jobs.push({ lang, part: open.slice(i, i + WORDS_PER_JOB), name: `${lang}_${i / WORDS_PER_JOB}` })
    console.log(`Pisownia ${lang}: slow ${all.size}, do oceny ${open.length}`)
  }
  const ask = (round) => send('pisownia', jobs.map(({ lang, part, name }) => ({ name: `${name}_${round}`, task: JSON.stringify({ jezyk: lang, slowa: part }) })))
  const answers = [ask('a'), ask('b')]
  for (const { lang, part, name } of jobs) {
    const [a, b] = answers.map((texts, i) => parseAnswer(texts.get(`${name}_${'ab'[i]}`) || '')?.zle)
    if (!a || !b) continue // bez dwoch odpowiedzi - nastepnym razem
    for (const w of part) judged[lang][w] = a[w] && b[w] && a[w] !== w ? String(b[w]) : null
  }
  const removed = []
  for (const [id, slots] of Object.entries(saved)) {
    for (const [slot, sentence] of Object.entries(slots)) {
      const bad = LANGS.flatMap((l) => words(sentence[l] || '').filter((w) => judged[l][w]).map((w) => `${l}: ${w} -> ${judged[l][w]}`))
      if (!bad.length) continue
      removed.push({ id, slot, bad, sentence })
      delete slots[slot]
    }
  }
  return removed
}

module.exports = { checkSpelling }
