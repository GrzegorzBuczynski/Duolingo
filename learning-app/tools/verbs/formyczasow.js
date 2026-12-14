/** Pelna odmiana pojecia: zlozenie list, formy.json i polski.json (morph.js) w formy dla kazdego jezyka i slotu. */
const M = require('./morph')

// zwrotne z dopelnieniem dalszym - imieslow bez uzgodnienia (elles se sont parlé)
const FR_INVARIABLE = new Set(['parler', 'plaire', 'téléphoner', 'succéder', 'ressembler', 'sourire', 'demander', 'nuire', 'rendre', 'faire'])
// czasy zlozone z etre (oprocz zwrotnych); uzycia przechodnie ("sortir" = wyjmowac) maja "avoir" w poprawki.json
const FR_ETRE = /^(aller|(de|re|inter|par|pro|sur)?venir|arriver|(re)?partir|rester|naître|mourir|décéder|(re)?tomber|r?entrer|retourner|sortir|(re)?monter|(re)?descendre|passer)$/
// czas -> ktore sloty trzeba pokazac w zdaniu przykladowym (pozostale to wolne tlumaczenie)
const CHECKED = {
  en: ['PQP', 'IMPF', 'PAST', 'PERF', 'PRES', 'CONT', 'NEAR', 'FUT', 'COND', 'COND2'],
  es: ['PQP', 'IMPF', 'PAST', 'PERF', 'PRES', 'CONT', 'NEAR', 'FUT', 'COND', 'COND2', 'SUBJ', 'SUBJ2'],
  fr: ['PQP', 'LIT', 'IMPF', 'PAST', 'PRES', 'NEAR', 'FUT', 'COND', 'COND2', 'SUBJ', 'SUBJ2'],
}

// "pada": it rains, llueve, il pleut; "boli": it hurts
const IMPERSONAL = {
  '3s': { en: (f) => f.replace('he/she|', 'it|'), es: (f) => f.replace('él/ella|', '|'), fr: (f) => f.replace('il/elle|', 'il|') },
  3: { en: (f) => f.replace('he/she|', 'he/she/it|') },
}

/** { pl, en, es, fr }: slot -> 6 form ('' dla osoby, ktorej czasownik nie ma) albo null, gdy brakuje tabeli. */
function conjugate(verb, forms, polish) {
  const traits = polish[verb.id]
  if (!traits) return null
  const who = verb.persons ?? traits.persons
  const out = { pl: M.polish({ ...traits, neuter: who === '3s' }) }
  if (verb.en) {
    const t = verb.formsEn ?? forms.en[verb.en.head]
    if (!t && !M.EN_IRREGULAR[verb.en.head]) return null
    out.en = M.english(verb.en.head, verb.en.rest, t, { stative: traits.stative })
  }
  if (verb.es) {
    if (!forms.es[verb.es.head]) return null
    out.es = M.spanish(verb.es.head, verb.es.rest, forms.es[verb.es.head], verb.es)
  }
  if (verb.fr) {
    if (!forms.fr[verb.fr.head]) return null
    const invariable = verb.fr.reflexive && FR_INVARIABLE.has(verb.fr.head)
    out.fr = M.french(verb.fr.head, verb.fr.rest, forms.fr[verb.fr.head], { ...verb.fr, invariable, aux: FR_ETRE.test(verb.fr.head) && !verb.avoir ? 'etre' : 'avoir' })
  }
  if (traits.stative && out.es) delete out.es.CONT // "estoy sabiendo" - jak w angielskim, stan bez formy ciaglej
  const persons = M.PERSONS[who]
  const only = IMPERSONAL[who]
  for (const [lang, slots] of Object.entries(out)) {
    for (const slot of Object.keys(slots)) {
      slots[slot] = slots[slot].map((f, i) => (persons.includes(i) ? only?.[lang]?.(f) ?? f : ''))
    }
  }
  return out
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Wyrazenie: forma w zdaniu, slowa po kolei, miedzy nimi najwyzej 3 inne ("have already done", "n'ai pas fait"). */
function formPattern(form) {
  const text = form.split('|').pop().replace(/’/g, "'")
  const words = text.split(' ').filter((w) => w !== '...').map((w, i) => {
    if (i && /[aeií]r$/.test(w)) return `${escape(w)}(?:me|te|se|nos|os|l[aeo]s?)?` // hiszpanskie "voy a dar" -> "voy a darte"
    if (w.includes('/')) return `(?:${w.split('/').map(escape).join('|')})`
    return escape(w).replace(/\\\(e\\\)/g, 'e?').replace(/\\\(es\\\)/g, '(?:es)?').replace(/\\\(s\\\)/g, 's?')
  })
  return new RegExp(`(?<![\\p{L}])${words.join("(?:[\\s,]+[^\\s]+){0,3}?[\\s,]+")}(?![\\p{L}])`, 'iu')
}

const hasForm = (sentence, forms) => forms.filter(Boolean).some((f) => formPattern(f).test(sentence.replace(/’/g, "'")))

module.exports = { CHECKED, conjugate, formPattern, hasForm }
