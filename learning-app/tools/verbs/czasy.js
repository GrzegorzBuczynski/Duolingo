/**
 * Czasy pokazywane w widoku czasownika, od lewej (przeszlosc) do prawej (przyszlosc, potem tryby).
 * slot - znaczenie z morph.js, name - nazwa w jezyku nauki, label - wyjasnienie po polsku. Widok zaczyna sie od PRES.
 */
const TENSES = {
  en: [
    ['PQP', 'Past Perfect', 'wcześniej niż inna przeszłość'],
    ['PERF', 'Present Perfect', 'skutek lub doświadczenie do dziś'],
    ['IMPF', 'Past Continuous', 'trwało w przeszłości'],
    ['PAST', 'Past Simple', 'przeszły, zakończony'],
    ['PRES', 'Present Simple', 'teraźniejszy: zwykle, zawsze'],
    ['CONT', 'Present Continuous', 'teraźniejszy: właśnie teraz'],
    ['NEAR', 'Be going to', 'przyszły: plan, zamiar'],
    ['FUT', 'Future Simple', 'przyszły'],
    ['COND', 'Conditional', 'przypuszczający: zrobiłbym'],
    ['COND2', 'Conditional Perfect', 'przypuszczający o przeszłości'],
  ],
  es: [
    ['PQP', 'Pluscuamperfecto', 'wcześniej niż inna przeszłość'],
    ['IMPF', 'Pretérito imperfecto', 'przeszły: trwało, powtarzało się'],
    ['PAST', 'Pretérito indefinido', 'przeszły, zakończony'],
    ['PERF', 'Pretérito perfecto', 'przeszły: do dziś, dzisiaj'],
    ['PRES', 'Presente', 'teraźniejszy'],
    ['CONT', 'Estar + gerundio', 'teraźniejszy: właśnie teraz'],
    ['NEAR', 'Ir a + infinitivo', 'przyszły: plan, zaraz'],
    ['FUT', 'Futuro simple', 'przyszły'],
    ['COND', 'Condicional simple', 'przypuszczający: zrobiłbym'],
    ['COND2', 'Condicional compuesto', 'przypuszczający o przeszłości'],
    ['SUBJ', 'Presente de subjuntivo', 'łączący: żebym zrobił'],
    ['SUBJ2', 'Imperfecto de subjuntivo', 'łączący w przeszłości'],
  ],
  fr: [
    ['PQP', 'Plus-que-parfait', 'wcześniej niż inna przeszłość'],
    ['LIT', 'Passé simple', 'przeszły w książkach'],
    ['IMPF', 'Imparfait', 'przeszły: trwało, powtarzało się'],
    ['PAST', 'Passé composé', 'przeszły, zakończony'],
    ['PRES', 'Présent', 'teraźniejszy'],
    ['NEAR', 'Futur proche', 'przyszły: plan, zaraz'],
    ['FUT', 'Futur simple', 'przyszły'],
    ['COND', 'Conditionnel présent', 'przypuszczający: zrobiłbym'],
    ['COND2', 'Conditionnel passé', 'przypuszczający o przeszłości'],
    ['SUBJ', 'Subjonctif présent', 'łączący: żebym zrobił'],
    ['SUBJ2', 'Subjonctif passé', 'łączący w przeszłości'],
  ],
}

const tenses = () => Object.fromEntries(Object.entries(TENSES).map(([lang, list]) => [lang, list.map(([slot, name, label]) => ({ slot, name, label }))]))

module.exports = { tenses }
