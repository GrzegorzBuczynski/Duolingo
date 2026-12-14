import { wordKey } from '../story/words'

// Ktory czas pokazac, gdy forma pasuje do kilku: najpierw najczestsze
const FIRST = ['PRES', 'PAST', 'IMPF', 'FUT', 'COND', 'SUBJ', 'LIT', 'PERF', 'CONT', 'NEAR', 'PQP', 'COND2', 'SUBJ2']
export const START = 'PRES'

/** Slowa formy razem z wariantami rodzaju i liczby: "suis allé(e)s" -> suis, allé, allée, allés, allées. */
function formWords(form) {
  return form.split(/[\s/]+/).flatMap((word) => {
    const [base, ...endings] = word.split(/[()]+/).filter(Boolean)
    return endings.reduce((all, end) => [...all, ...all.map((w) => w + end)], [base ?? ''])
  }).map(wordKey)
}

/** Czy wiersz odmiany zawiera slowo z opowiesci ("got" w "got up", "j'ai" = "ai"). */
export function rowHasWord(row, word) {
  if (!word) return false
  const words = formWords(row.form)
  return words.includes(word) || words.includes(word.replace(/^[^']{1,2}'/, ''))
}

/** Indeks czasu na start: pierwszy, do ktorego pasuje slowo; bez slowa (albo bez trafienia) - terazniejszy. */
export function startTense(tenses, word) {
  const at = (slot) => tenses.findIndex((t) => t.slot === slot)
  const slot = FIRST.find((s) => tenses[at(s)]?.rows.some((row) => rowHasWord(row, word))) ?? START
  return Math.max(0, at(slot))
}
