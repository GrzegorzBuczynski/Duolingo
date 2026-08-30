import { useRef, useState } from 'react'
import { isAnswerCorrect } from '../components/quiz/quizLogic'

/**
 * Kolejka pytań w stylu Duolingo: błędne wracaja na koniec,
 * petla do momentu az wszystkie beda poprawne.
 * Poprawnosc liczy sie tylko z PIERWSZEGO podejscia.
 */
export function useQuiz(questions) {
  const [queue, setQueue] = useState(questions)
  const [answer, setAnswer] = useState(null)
  const [answered, setAnswered] = useState(false)
  const [wasCorrect, setWasCorrect] = useState(false)
  const [result, setResult] = useState(null)
  const wrongFirst = useRef(0)
  const wrongTotal = useRef(0)
  const seen = useRef(new Set())

  function submit() {
    const current = queue[0]
    if (!answered) {
      const isFirstAttempt = !seen.current.has(current)
      seen.current.add(current)
      const ok = isAnswerCorrect(current, answer)
      setWasCorrect(ok)
      if (!ok) {
        wrongTotal.current += 1
        if (isFirstAttempt) wrongFirst.current += 1
      }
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
      const firstTry = questions.length - wrongFirst.current
      setResult({
        accuracy: Math.round((firstTry / questions.length) * 100),
        firstTry,
        total: questions.length,
        repeats: wrongTotal.current,
      })
      return
    }
    setAnswer(null)
    setAnswered(false)
    setQueue(rest)
  }

  function restart() {
    wrongFirst.current = 0
    wrongTotal.current = 0
    seen.current = new Set()
    setQueue(questions)
    setAnswer(null)
    setAnswered(false)
    setWasCorrect(false)
    setResult(null)
  }

  return {
    current: queue[0],
    remaining: queue.length,
    answer,
    setAnswer,
    answered,
    wasCorrect,
    result,
    percent: Math.round(((questions.length - queue.length) / questions.length) * 100),
    submit,
    restart,
  }
}
