// Angielskie formy sciagniete = pelne ("I'm" = "I am"); te same zamiany po obu stronach porownania
const CONTRACTIONS = [
  [/\bwon't\b/g, 'will not'], [/\bcan't\b|\bcannot\b/g, 'can not'], [/n't\b/g, ' not'], [/\bi'm\b/g, 'i am'],
  [/'re\b/g, ' are'], [/'ve\b/g, ' have'], [/'ll\b/g, ' will'],
  [/\b(it|he|she|that|there|what|where|who|how)'s\b/g, '$1 is'],
]

// Porownanie wpisanej odpowiedzi: bez wielkosci liter, nadmiarowych spacji, interpunkcji i rodzaju apostrofu
// oraz bez "to" przed angielskim bezokolicznikiem ("be" = "to be")
export function normalizeTyped(text) {
  const plain = String(text ?? '').toLowerCase().replace(/[’`]/g, "'").replace(/[.,!?¿¡…;:]+/g, ' ')
  return CONTRACTIONS.reduce((t, [from, to]) => t.replace(from, to), plain).replace(/\s+/g, ' ').trim()
    .replace(/^to (?=\S)/, '')
}

export function isAnswerCorrect(question, answer) {
  if (question.type === 'multiple_choice') return answer === question.correct
  if (question.type === 'typing' || question.type === 'listening') {
    return question.correct.some((c) => normalizeTyped(c) === normalizeTyped(answer))
  }
  if (question.type === 'word_blocks') {
    return JSON.stringify(answer) === JSON.stringify(question.correct_order)
  }
  if (question.type === 'matching') return matchingCorrect(question, answer)
  if (question.type === 'sentence_tiles') {
    return normalizeTyped((answer || []).join(' ')) === normalizeTyped(question.correct.join(' '))
  }
  return false
}

function matchingCorrect(question, answer) {
  const norm = (pairs) => pairs.map((p) => [...p].sort().join('=')).sort().join(';')
  return norm(answer) === norm(question.pairs)
}

export function correctAnswerText(question) {
  if (question.type === 'multiple_choice') return question.correct
  if (question.type === 'typing' || question.type === 'listening') return question.correct[0]
  if (question.type === 'matching') {
    return question.pairs.map((p) => p.join(' – ')).join(', ')
  }
  if (question.type === 'sentence_tiles') return question.text
  return (question.correct_order || []).join(' ')
}

export function hasAnswer(answer) {
  if (Array.isArray(answer)) return answer.length > 0
  return answer !== null && String(answer).trim().length > 0
}
