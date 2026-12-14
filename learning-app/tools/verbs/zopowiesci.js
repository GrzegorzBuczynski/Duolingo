/**
 * Dodatkowe przyklady czasownikow z opowiesci (przetlumaczone i nagrane, wiec bez zlecania): zdanie, w ktorym slowo
 * oznaczone tym czasownikiem (pole `verb` slowniczka) stoi w danym czasie. Program bierze tylko zdania, w ktorych czas
 * jest jednoznaczny - lepiej mniej przykladow niz przyklad pod zlym czasem.
 */
const fs = require('fs')
const { wordKey } = require('../tts')
const { hasForm } = require('./formyczasow')
const { loadStories, sourceOf } = require('./opowiesci')

const LEVELS = ['A1', 'A2', 'B1', 'B1.1', 'B2', 'B2.1', 'B2.2']
const MAX_LENGTH = 75
// czasowniki posilkowe: ich formy stoja w kazdym czasie zlozonym ("a" w "a mangé"), czasu nie da sie rozpoznac
const AUXILIARY = {
  en: new Set(['be', 'have', 'do', 'can', 'go', 'get']),
  es: new Set(['haber', 'ser', 'estar', 'ir']),
  fr: new Set(['avoir', 'être', 'aller', 'faire']),
}
// czasy zlozone od najbardziej szczegolowego: "would have played" zawiera tez "have played" i "played"
const COMPOUND = {
  en: ['COND2', 'PQP', 'PERF', 'NEAR', 'FUT', 'COND', 'IMPF', 'CONT'],
  es: ['COND2', 'PQP', 'PERF', 'NEAR', 'CONT'],
  fr: ['COND2', 'SUBJ2', 'PQP', 'PAST', 'NEAR'],
}
const PASSIVE = { en: /\b(been|being)\b/i, es: /\b(sido|siendo)\b/i, fr: /(^|\s)été\b/i }
// przed angielska forma prosta: bezokolicznik po czasowniku modalnym, strona bierna, czas zlozony
const EN_BEFORE = new Set(("to will would can could should must may might shall do does did let lets let's make makes made help helps helped not "
  + 'is are was were be am has have had get gets got who that and or').split(' '))

// po angielskiej formie na -ed: imieslow, nie czas przeszly ("surrounded by", "tired from work", "a village called Elm")
const EN_PARTICIPLE = /^(by|from|with)$|^\p{Lu}/u
const IF = { en: /\bif\b/i, es: /(^|\s)si\s/i, fr: /(^|\s)(si\s|s'ils?\s)/i }

/** Czas zdania dla czasownika albo null, gdy nie jest pewny. forms - odmiana w jezyku zdania (slot -> formy). */
function tenseOf(text, lang, verb, forms, slots) {
  const found = slots.filter((s) => forms[s] && hasForm(text, forms[s]))
  if (!found.length || PASSIVE[lang].test(text)) return null
  const compound = COMPOUND[lang].find((s) => found.includes(s))
  if (compound) return compound
  const that = /(^|\s)(que|qu'\S+|cuando|ojalá)\b/i.test(text)
  const simple = found.filter((s) => !(lang === 'fr' && s === 'SUBJ' && !that && found.length > 1)) // "mange": bez "que" to nie subjonctif
  if (simple.length !== 1) return null
  const [slot] = simple
  if (slot.startsWith('SUBJ') && !that) return null // tryb rozkazujacy
  if ((slot === 'IMPF' || (lang === 'en' && slot === 'PAST')) && IF[lang].test(text)) return null // "si je trouvais" to warunek, nie przeszlosc
  const raw = text.split(/\s+/)
  const words = raw.map(wordKey)
  const first = new Set(forms[slot].filter(Boolean).map((f) => f.split('|').pop().split(' ')[0].toLowerCase()))
  const at = words.findIndex((w) => first.has(w))
  if (lang === 'en' && (at < 1 || words.slice(Math.max(0, at - 2), at).some((w) => EN_BEFORE.has(w)))) return null
  if (lang === 'en' && slot === 'PAST' && (/,$/.test(raw[at - 1]) || EN_PARTICIPLE.test(raw[at + 1] ?? ''))) return null
  if (lang !== 'en' && !verb[lang].reflexive && /(^|\s)(se\s|s')/i.test(text)) return null // "s'appelle" to inny czasownik niz "appeler"
  return slot
}

/** Zdania opowiesci wedlug jezyka i czasownika: "fr s1e0119" -> [{ story, level, sentence: { fr, pl, es } }]. */
function verbSentences() {
  const index = new Map()
  for (const { id, lang, files } of loadStories()) {
    const versions = files.map((file) => ({ source: sourceOf(file), data: JSON.parse(fs.readFileSync(file, 'utf8')) }))
    const [{ data: { level, sentences, glossary } }] = versions
    sentences.forEach(({ text }, i) => {
      if (text.length > MAX_LENGTH || text.split(/\s+/).length < 3 || /["«»„”“:—–]/.test(text)) return
      const sentence = { [lang]: text }
      for (const { source, data } of versions) if (data.sentences[i]?.text === text) sentence[source] = data.sentences[i].translation
      for (const verb of new Set(text.split(/\s+/).map((w) => glossary[wordKey(w)]?.verb).filter(Boolean))) {
        const key = `${lang} ${verb}`
        if (!index.has(key)) index.set(key, [])
        index.get(key).push({ story: id, level, sentence })
      }
    })
  }
  return index
}

/**
 * Przyklady czasownika z opowiesci: slot -> zdania, najwyzej `count` na czas, kazde z innej opowiesci;
 * najpierw opowiesci nie trudniejsze niz czasownik, potem krotsze zdania. targets - wymagane tlumaczenia.
 */
function storyExamples(index, { verb, forms }, lang, slots, targets, count) {
  if (!forms[lang] || AUXILIARY[lang].has(verb[lang].head)) return {}
  const own = LEVELS.indexOf(verb.level)
  const harder = (it) => Math.max(0, LEVELS.indexOf(it.level) - Math.max(own, 1)) // czasownik A1: dobre sa tez opowiesci A2
  const list = [...(index.get(`${lang} ${verb.id}`) ?? [])].filter((it) => targets.every((t) => it.sentence[t]))
    .sort((a, b) => harder(a) - harder(b) || a.sentence[lang].length - b.sentence[lang].length)
  const out = {}
  const used = new Set()
  for (const { story, sentence } of list) {
    const slot = tenseOf(sentence[lang], lang, verb, forms[lang], slots)
    if (!slot || used.has(`${slot} ${story}`) || (out[slot]?.length ?? 0) >= count) continue
    used.add(`${slot} ${story}`)
    ;(out[slot] ??= []).push(sentence)
  }
  return out
}

module.exports = { storyExamples, verbSentences }
