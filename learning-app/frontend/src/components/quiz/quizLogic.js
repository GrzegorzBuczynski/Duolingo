export function isAnswerCorrect(question, answer) {
  if (question.type === 'multiple_choice') return answer === question.correct
  if (question.type === 'typing') return question.correct.includes(String(answer).trim())
  if (question.type === 'word_blocks') {
    return JSON.stringify(answer) === JSON.stringify(question.correct_order)
  }
  return false
}

export function correctAnswerText(question) {
  if (question.type === 'multiple_choice') return question.correct
  if (question.type === 'typing') return question.correct[0]
  return (question.correct_order || []).join(' ')
}

export function hasAnswer(answer) {
  if (Array.isArray(answer)) return answer.length > 0
  return answer !== null && String(answer).trim().length > 0
}
