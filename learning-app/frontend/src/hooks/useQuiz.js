import { useState } from 'react'
import { isAnswerCorrect } from '../components/quiz/quizLogic'

export function useQuiz(questions, onCorrectFinish) {
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState(null)
  const [answered, setAnswered] = useState(false)
  const [wasCorrect, setWasCorrect] = useState(false)
  const [correctCount, setCorrectCount] = useState(0)

  function submit() {
    if (!answered) {
      const ok = isAnswerCorrect(questions[index], answer)
      setWasCorrect(ok)
      if (ok) setCorrectCount((c) => c + 1)
      setAnswered(true)
      return
    }
    if (index + 1 >= questions.length) {
      onCorrectFinish(Math.round((correctCount / questions.length) * 100))
      return
    }
    setAnswer(null)
    setAnswered(false)
    setIndex((i) => i + 1)
  }

  return {
    index,
    answer,
    setAnswer,
    answered,
    wasCorrect,
    percent: Math.round((index / questions.length) * 100),
    submit,
  }
}
