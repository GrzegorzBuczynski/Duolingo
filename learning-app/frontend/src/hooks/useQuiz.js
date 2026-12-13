import { useRef, useState } from 'react'
import { isAnswerCorrect } from '../components/quiz/quizLogic'

/**
 * Kolejka pytań w stylu Duolingo: błędne wracaja na koniec,
 * petla do momentu az wszystkie beda poprawne.
 * Poprawnosc liczy sie tylko z PIERWSZEGO podejscia; onFirstResult(pytanie, poprawnie) - raz na pytanie.
 * drop() - usuwa biezace pytanie z rundy (np. karta wyrzucona z nauki); nie liczy sie do wyniku.
 */
export function useQuiz(questions, onFirstResult) {
  const [queue, setQueue] = useState(questions)
  const [answer, setAnswer] = useState(null)
  const [answered, setAnswered] = useState(false)
  const [wasCorrect, setWasCorrect] = useState(false)
  const [result, setResult] = useState(null)
  const [step, setStep] = useState(0) // kolejne wyswietlenie pytania (takze powrot blednego) - klucz widoku odpowiedzi
  const wrongFirst = useRef(new Set())
  const wrongTotal = useRef(0)
  const dropped = useRef(0)
  const seen = useRef(new Set())

  function finish() {
    const total = questions.length - dropped.current
    const firstTry = total - wrongFirst.current.size
    setResult({
      accuracy: total ? Math.round((firstTry / total) * 100) : 0,
      firstTry,
      total,
      repeats: wrongTotal.current,
    })
  }

  function submit() {
    const current = queue[0]
    if (!answered) {
      const isFirstAttempt = !seen.current.has(current)
      seen.current.add(current)
      const ok = isAnswerCorrect(current, answer)
      setWasCorrect(ok)
      if (!ok) {
        wrongTotal.current += 1
        if (isFirstAttempt) wrongFirst.current.add(current)
      }
      if (isFirstAttempt) onFirstResult?.(current, ok)
      setAnswered(true)
      return
    }
    const rest = queue.slice(1)
    setStep((s) => s + 1)
    if (!wasCorrect) {
      setAnswer(null)
      setAnswered(false)
      setQueue([...rest, current])
      return
    }
    if (rest.length === 0) {
      finish()
      return
    }
    setAnswer(null)
    setAnswered(false)
    setQueue(rest)
  }

  function drop() {
    const current = queue[0]
    wrongFirst.current.delete(current)
    dropped.current += 1
    const rest = queue.slice(1)
    setStep((s) => s + 1)
    setAnswer(null)
    setAnswered(false)
    setQueue(rest)
    if (rest.length === 0) finish()
  }

  function restart() {
    wrongFirst.current = new Set()
    wrongTotal.current = 0
    dropped.current = 0
    setStep((s) => s + 1)
    seen.current = new Set()
    setQueue(questions)
    setAnswer(null)
    setAnswered(false)
    setWasCorrect(false)
    setResult(null)
  }

  return {
    current: queue[0],
    step,
    remaining: queue.length,
    answer,
    setAnswer,
    answered,
    wasCorrect,
    result,
    percent: Math.round(((questions.length - queue.length) / questions.length) * 100),
    submit,
    drop,
    restart,
  }
}
