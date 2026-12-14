/**
 * Skladanie form czasownika w "slotach" czasow z tabel prostych form (tools/verbs/formy.json, polski.json).
 * Slot = znaczenie wspolne dla jezykow, np. PAST: EN "did", FR passe compose "ai fait", ES indefinido "hice", PL "zrobiłem".
 * Formy EN/ES/FR: "zaimek|forma" ("j'|ai fait"); PL: sama forma. Zawsze 6 osob: ja, ty, on/ona, my, wy, oni.
 */
const SLOTS = ['PQP', 'LIT', 'IMPF', 'PAST', 'PERF', 'PRES', 'CONT', 'NEAR', 'FUT', 'COND', 'COND2', 'SUBJ', 'SUBJ2']
const SIX = [0, 1, 2, 3, 4, 5]
/** Osoby, w ktorych czasownik wystepuje: wszystkie, tylko "ono/to" (padac), tylko 3. osoba (boleć). */
const PERSONS = { all: SIX, '3s': [2], 3: [2, 5] }

const join = (...parts) => parts.filter(Boolean).join(' ')

// ---------- angielski ----------
const EN_PRON = ['I', 'you', 'he/she', 'we', 'you', 'they']
const EN_SELF = ['myself', 'yourself', 'himself/herself', 'ourselves', 'yourselves', 'themselves']
const EN_BE = ['am', 'are', 'is', 'are', 'are', 'are']
const EN_WAS = ['was', 'were', 'was', 'were', 'were', 'were']
const EN_HAVE = ['have', 'have', 'has', 'have', 'have', 'have']
const EN_IRREGULAR = {
  be: { prs: EN_BE, pst: EN_WAS, pp: 'been', ing: 'being' },
  can: { prs: Array(6).fill('can'), pst: Array(6).fill('could'), pp: 'been able to', ing: null, inf: 'be able to' },
}

/** t: { prs3, pst, pp, ing } z UniMorph albo wpis EN_IRREGULAR. */
function english(head, rest, t, { stative }) {
  const irregular = EN_IRREGULAR[head]
  const inf = irregular?.inf ?? head
  const { pp, ing } = irregular ?? t
  const prs = irregular?.prs ?? SIX.map((i) => (i === 2 ? t.prs3 : head))
  const pst = irregular?.pst ?? Array(6).fill(t.pst)
  const row = (f) => SIX.map((i) => `${EN_PRON[i]}|${join(f(i), rest.replace(/\boneself\b/, EN_SELF[i]))}`)
  const out = {
    PQP: row(() => `had ${pp}`),
    PAST: row((i) => pst[i]),
    PERF: row((i) => `${EN_HAVE[i]} ${pp}`),
    PRES: row((i) => prs[i]),
    NEAR: row((i) => `${EN_BE[i]} going to ${inf}`),
    FUT: row(() => `will ${inf}`),
    COND: row(() => `would ${inf}`),
    COND2: row(() => `would have ${pp}`),
  }
  if (ing && !stative) {
    out.IMPF = row((i) => `${EN_WAS[i]} ${ing}`)
    out.CONT = row((i) => `${EN_BE[i]} ${ing}`)
  }
  return out
}

// ---------- hiszpanski ----------
const ES_PRON = ['yo', 'tú', 'él/ella', 'nosotros', 'vosotros', 'ellos']
const ES_REFL = ['me', 'te', 'se', 'nos', 'os', 'se']
const ES_HABER = {
  prs: ['he', 'has', 'ha', 'hemos', 'habéis', 'han'],
  ipf: ['había', 'habías', 'había', 'habíamos', 'habíais', 'habían'],
  cond: ['habría', 'habrías', 'habría', 'habríamos', 'habríais', 'habrían'],
}
const ES_ESTAR = ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están']
const ES_IR = ['voy', 'vas', 'va', 'vamos', 'vais', 'van']

/** t: { prs, ipf, pfv, fut, cond, sbj, sbj2 (po 6 form), ger, pp }. */
function spanish(head, rest, t, { reflexive, negative }) {
  const no = negative ? 'no' : ''
  const row = (f, que = '') => SIX.map((i) => `${que}${ES_PRON[i]}|${join(no, f(i), rest)}`)
  const simple = (forms) => (i) => join(reflexive && ES_REFL[i], forms[i])
  const compound = (aux, part) => (i) => join(reflexive && ES_REFL[i], aux[i], part)
  return {
    PQP: row(compound(ES_HABER.ipf, t.pp)),
    IMPF: row(simple(t.ipf)),
    PAST: row(simple(t.pfv)),
    LIT: row(simple(t.pfv)),
    PERF: row(compound(ES_HABER.prs, t.pp)),
    PRES: row(simple(t.prs)),
    CONT: row(compound(ES_ESTAR, t.ger)),
    NEAR: row((i) => `${ES_IR[i]} a ${head}${reflexive ? ES_REFL[i] : ''}`),
    FUT: row(simple(t.fut)),
    COND: row(simple(t.cond)),
    COND2: row(compound(ES_HABER.cond, t.pp)),
    SUBJ: row(simple(t.sbj), 'que '),
    SUBJ2: row(simple(t.sbj2), 'que '),
  }
}

// ---------- francuski ----------
const FR_PRON = ['je', 'tu', 'il/elle', 'nous', 'vous', 'ils/elles']
const FR_REFL = ['me', 'te', 'se', 'nous', 'vous', 'se']
const FR_POSS = { sa: ['ma', 'ta', 'sa', 'notre', 'votre', 'leur'], son: ['mon', 'ton', 'son', 'notre', 'votre', 'leur'], ses: ['mes', 'tes', 'ses', 'nos', 'vos', 'leurs'] }
const FR_AVOIR = {
  prs: ['ai', 'as', 'a', 'avons', 'avez', 'ont'],
  ipf: ['avais', 'avais', 'avait', 'avions', 'aviez', 'avaient'],
  cond: ['aurais', 'aurais', 'aurait', 'aurions', 'auriez', 'auraient'],
  sbj: ['aie', 'aies', 'ait', 'ayons', 'ayez', 'aient'],
}
const FR_ETRE = {
  prs: ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'],
  ipf: ['étais', 'étais', 'était', 'étions', 'étiez', 'étaient'],
  cond: ['serais', 'serais', 'serait', 'serions', 'seriez', 'seraient'],
  sbj: ['sois', 'sois', 'soit', 'soyons', 'soyez', 'soient'],
}
const FR_ALLER = ['vais', 'vas', 'va', 'allons', 'allez', 'vont']
// h przydechowe - bez elizji (je hais, se hâter)
const FR_H_ASPIRE = /^(hurl|haï|hai|hais|harcel|harcèl|hauss|hât|heurt|hiss|hoch|halet|halèt|hach|handicap|happ|harponn|hél|hèl|hériss|hu[ae]|hant|hasard|hach)/i
const FR_VOWEL = /^[aeiouyhàâäéèêëîïôöùûüœ]/i
const elides = (word) => FR_VOWEL.test(word) && !FR_H_ASPIRE.test(word)
/** "je" + "ai" -> "j'ai"; "je" + "fais" -> "je fais". */
const elide = (clitic, next) => (elides(next) ? `${clitic.slice(0, -1)}'${next}` : `${clitic} ${next}`)
const frReflexive = (i, next) => (i === 3 || i === 4 ? `${FR_REFL[i]} ${next}` : elide(FR_REFL[i], next))
// imieslow przy etre: rodzaj i liczba zalezne od osoby ("allé(e)s", a po -s: "assis(es)")
const agree = (pp, i) => `${pp}${['(e)', '(e)', '(e)', pp.endsWith('s') ? '(es)' : '(e)s', '(e)(s)', pp.endsWith('s') ? '(es)' : '(e)s'][i]}`

/** t: { prs, ipf, ps, fut, cond, sbj (po 6 form), pp }; aux: avoir | etre; invariable - imieslow bez uzgodnienia. */
function french(head, rest, t, { reflexive, aux, invariable, clitic }) {
  const pronoun = (i, form, que) => {
    const name = i === 0 && elides(form) ? "j'" : FR_PRON[i]
    return que ? (i === 2 || i === 5 ? `qu'${name}` : `que ${name}`) : name
  }
  const restOf = (i) => {
    const [first, ...others] = (rest || '').split(' ')
    return FR_POSS[first] ? join(FR_POSS[first][i], ...others) : rest
  }
  const row = (f, que = false) => SIX.map((i) => {
    const form = join(f(i), restOf(i))
    return `${pronoun(i, form, que)}|${form}`
  })
  const withClitics = (i, form) => (reflexive ? frReflexive(i, form) : clitic ? `${clitic}${form}` : form)
  const simple = (forms) => (i) => withClitics(i, forms[i])
  const etre = reflexive || aux === 'etre'
  const part = (i) => (etre && !invariable ? agree(t.pp, i) : t.pp)
  const compound = (tense) => (i) => `${withClitics(i, (etre ? FR_ETRE : FR_AVOIR)[tense][i])} ${part(i)}`
  const infinitive = (i) => withClitics(i, head)
  return {
    PQP: row(compound('ipf')),
    ...(t.ps && { LIT: row(simple(t.ps)) }), // distraire, soustraire nie maja passe simple
    IMPF: row(simple(t.ipf)),
    PAST: row(compound('prs')),
    PERF: row(compound('prs')),
    PRES: row(simple(t.prs)),
    CONT: row((i) => `${FR_ETRE.prs[i]} en train ${elide('de', infinitive(i))}`),
    NEAR: row((i) => `${FR_ALLER[i]} ${infinitive(i)}`),
    FUT: row(simple(t.fut)),
    COND: row(simple(t.cond)),
    COND2: row(compound('cond')),
    SUBJ: row(simple(t.sbj), true),
    SUBJ2: row(compound('sbj'), true),
  }
}

// ---------- polski ----------
const PL_BE = ['będę', 'będziesz', 'będzie', 'będziemy', 'będziecie', 'będą']
const PL_BY = ['bym', 'byś', 'by', 'byśmy', 'byście', 'by']
const PL_ZEBY = ['żebym', 'żebyś', 'żeby', 'żebyśmy', 'żebyście', 'żeby']

/** Czas przeszly z 4 form: { ja: "szedłem", on: "szedł", ona: "szła", oni: "szli" } -> [meska, zenska] dla 6 osob. */
function polishPast({ ja, on, ona, oni }) {
  const one = `${ona.slice(0, -1)}y` // szły
  return [
    [ja, `${ona}m`], [`${ja.slice(0, -1)}ś`, `${ona}ś`], [on, ona],
    [`${oni}śmy`, `${one}śmy`], [`${oni}ście`, `${one}ście`], [oni, one],
  ]
}

const third = (past, i) => (i < 3 ? past[2] : past[5])

/**
 * Jeden aspekt: { inf: "myć się", head: "myć", pres: [6], past: { ja, on, ona, oni } }.
 * pres - czas terazniejszy (niedokonany) albo przyszly prosty (dokonany). Reszta zwrotu zostaje wokol formy,
 * a "się"/"sobie" w formach zlozonych idzie po slowie posilkowym ("będę się mył").
 */
function polishAspect({ inf, head, pres, past }, future, neuter) {
  const [before, after] = [inf.slice(0, inf.indexOf(head)).trim(), inf.slice(inf.indexOf(head) + head.length).trim()]
  const [, clitic = '', tail = ''] = after.match(/^(się|sobie)?\s*(.*)$/) || []
  // bez osoby (pada, trzeba): rodzaj nijaki - "padało", "będzie padało", "padałoby"
  const neutral = `${past.ona.slice(0, -1)}o`
  const pair = ([m, f]) => (neuter ? neutral : `${m} / ${f}`)
  const simple = (form) => join(before, form, after)
  const compound = (aux, form) => join(before, aux, clitic, form, tail)
  const forms = polishPast(past)
  return {
    pres: SIX.map((i) => simple(pres[i])),
    past: SIX.map((i) => simple(pair(forms[i]))),
    future: SIX.map((i) => (future === 'simple' ? simple(pres[i]) : compound(PL_BE[i], pair(third(forms, i))))),
    cond: SIX.map((i) => simple(neuter ? `${neutral}by` : third(forms, i).map((f) => f + PL_BY[i]).join(' / '))),
    subj: SIX.map((i) => compound(PL_ZEBY[i], pair(third(forms, i)))),
  }
}

// "być" ma wlasny czas przyszly
const PL_TO_BE = (inf) => /^(nie )?być\b/.test(inf)

/** entry: { nd, dk, stative, neuter } (aspekt niedokonany / dokonany, ktorys moze byc null). */
function polish({ nd, dk, stative, neuter }) {
  const imperfective = nd && polishAspect(nd, 'compound', neuter)
  if (nd && PL_TO_BE(nd.inf)) {
    const rest = nd.inf.replace(/^(nie )?być\s*/, '')
    imperfective.future = PL_BE.map((f) => join(nd.inf.startsWith('nie ') && 'nie', f, rest))
  }
  const perfective = dk && polishAspect(dk, 'simple', neuter)
  const I = imperfective ?? perfective
  // stany (wiedzieć, mieć) zostaja niedokonane takze w czasach "zakonczonych"
  const P = stative ? I : perfective ?? imperfective
  const note = (list, text) => list.map((f) => `${f} (${text})`)
  return {
    PQP: note(P.past, 'wcześniej'),
    LIT: P.past,
    IMPF: I.past,
    PAST: P.past,
    PERF: note(P.past, 'już'),
    PRES: I.pres,
    CONT: note(I.pres, 'teraz'),
    NEAR: note(P.future, 'zaraz'),
    FUT: P.future,
    COND: P.cond,
    COND2: note(P.cond, 'wtedy'),
    SUBJ: P.subj,
    SUBJ2: note(P.subj, 'wtedy'),
  }
}

module.exports = { SLOTS, PERSONS, EN_IRREGULAR, english, spanish, french, polish }
