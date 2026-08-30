import { useRef, useState } from 'react'
import { isAnswerCorrect } from '../components/quiz/quizLogic'

/**
 * Kolejka pytań w stylu Duolingo: błędne wracaja na koniec,
 * petla do momentu az wszystkie beda poprawne.
 * Poprawnosc liczy sie tylko z PIERWSZEGO podejscia.
 */
export function useQuiz(questions, onCorrectFinish) {
  const [queue, setQueue] = useState(questions)
  const [answer, setAnswer] = useState(null)
  const [answered, setAnswered] = useState(false)
  const [wasCorrect, setWasCorrect] = useState(false)
  const wrongFirst = useRef(0)
  const seen = useRef(new Set())

  function submit() {
    const current = queue[0]
    if (!answered) {
      const isFirstAttempt = !seen.current.has(current)
      seen.current.add(current)
      const ok = isAnswerCorrect(current, answer)
      setWasCorrect(ok)
      if (!ok && isFirstAttempt) wrongFirst.current += 1
      setAnswered(true)
      return
    }
    const rest = queue.slice(1)
    if (!wasCorrect) {
      setAnswer(null)
      setAnswered(false)
      setQueue([...rest, current])
      return
    }
    if (rest.length === 0) {
      const accuracy = Math.round(((questions.length - wrongFirst.current) / questions.length) * 100)
      onCorrectFinish(accuracy)
      return
    }
    setAnswer(null)
    setAnswered(false)
    setQueue(rest)
  }

  return {
    current: queue[0],
    remaining: queue.length,
    answer,
    setAnswer,
    answered,
    wasCorrect,
    percent: Math.round(((questions.length - queue.length) / questions.length) * 100),
    submit,
  }
}
