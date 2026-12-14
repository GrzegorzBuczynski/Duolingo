import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuiz } from '../../hooks/useQuiz'
import { correctAnswerText, hasAnswer } from './quizLogic'
import AnswerArea from './AnswerArea'
import Feedback from './Feedback'
import { randomCheer } from './cheers'
import Sheet from '../layout/Sheet'
import ReportButton from '../report/ReportButton'

// Pary zatwierdzaja sie same po dopasowaniu wszystkich - zamiast "Sprawdz" od razu doping i "Dalej"
const autoSubmits = (question) => question?.type === 'matching'
const NUDGE_MS = 1800

/**
 * Przebieg quizu (lekcja sciezki albo cwiczenie z talii).
 * onComplete(result) - raz, po ukonczeniu; onRestart - wlasna "kolejna runda" (domyslnie powtorka tych samych pytan).
 * next {label, onClick} - drugi przycisk konca (glowny), np. nastepna lekcja.
 * onPairResult(question, indeksPary, zPomylka) - wynik kazdej dopasowanej pary (np. do kontenerow fiszek).
 * onQuestionResult(question, poprawnie) - wynik pierwszego podejscia do pytania (np. do kontenerow wpisywania).
 * place - nazwa ekranu do zgloszen bledow (robak przy pasku postepu), np. "Lekcja · Dom".
 * onExclude(question) - "Wyrzuc z nauki" (z potwierdzeniem); pytanie znika z rundy.
 */
export default function QuizView({ questions, onComplete, restartLabel = 'Powtórz', onRestart, next, onPairResult, onQuestionResult, onExclude, place }) {
  const quiz = useQuiz(questions, onQuestionResult)
  const [confirmExclude, setConfirmExclude] = useState(false)
  const [reporting, setReporting] = useState(false)
  const doneRef = useRef(false)
  const [nudge, setNudge] = useState(false)
  const nudgeTimer = useRef(null)

  useEffect(() => () => clearTimeout(nudgeTimer.current), [])

  // "Dalej" klikniete przed dopasowaniem wszystkich par - chwilowa podpowiedz w miejscu dopingu
  function showNudge() {
    clearTimeout(nudgeTimer.current)
    setNudge(true)
    nudgeTimer.current = setTimeout(() => setNudge(false), NUDGE_MS)
  }

  useEffect(() => {
    if (!quiz.result || doneRef.current) return
    doneRef.current = true
    onComplete?.(quiz.result)
  }, [quiz.result, onComplete])

  useEffect(() => {
    function onKey(e) {
      if (quiz.result || confirmExclude || reporting) return
      if (e.key === 'Enter' && (quiz.answered || hasAnswer(quiz.answer))) quiz.submit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [quiz.answered, quiz.answer, quiz.submit, quiz.result, confirmExclude, reporting])

  // Ostatnia para dopasowana -> zatwierdz bez czekania na przycisk
  useEffect(() => {
    if (autoSubmits(quiz.current) && !quiz.answered && hasAnswer(quiz.answer)) {
      setNudge(false)
      quiz.submit()
    }
  }, [quiz.answer])

  // Jeden doping na pytanie (losowany po odpowiedzi, nie przy kazdym renderze)
  const cheer = useMemo(() => (quiz.answered ? randomCheer() : null), [quiz.answered, quiz.remaining, quiz.current])

  function exclude() {
    setConfirmExclude(false)
    onExclude(quiz.current)
    quiz.drop()
  }

  function restart() {
    doneRef.current = false
    if (onRestart) onRestart()
    else quiz.restart()
  }

  if (quiz.result) {
    const { accuracy, firstTry, total, repeats } = quiz.result
    return (
      <div className="lesson-complete">
        <div className="complete-icon" aria-hidden="true">🎉</div>
        <h2 className="question">Ukończone!</h2>
        <div className="accuracy-badge">{accuracy}%</div>
        <p className="accuracy-label">poprawność z pierwszego podejścia</p>
        <p>
          Dobre za 1. razem: <strong>{firstTry}/{total}</strong> · Dodatkowe powtórki: <strong>{repeats}</strong>
        </p>
        {/* Wyjscie tylko przez "Wroc" w pierwszej linii */}
        <div className="row-actions">
          <button className={`btn ${next ? '' : 'primary'}`} onClick={restart}>{restartLabel}</button>
          {next && <button className="btn primary" onClick={next.onClick}>{next.label}</button>}
        </div>
      </div>
    )
  }

  const question = quiz.current
  return (
    <>
      <div className="session-row">
        <div className="session-progress"><span style={{ width: `${quiz.percent}%` }} /></div>
        <ReportButton onOpenChange={setReporting}
          where={{ place, number: quiz.step + 1, question: question.question, task: question, answer: quiz.answer }} />
      </div>
      {question.prompt && <p className="question-prompt">{question.prompt}</p>}
      <p className="question">{question.question}</p>
      <AnswerArea
        key={quiz.step}
        question={question}
        locked={quiz.answered}
        onAnswer={quiz.setAnswer}
        onPairResult={onPairResult}
      />
      {/* Daleko od "Sprawdz" na dole ekranu - zeby nie wyrzucic karty niechcacy */}
      {onExclude && !autoSubmits(question) && (
        <button className="fc-exclude" onClick={() => setConfirmExclude(true)}>Wyrzuć z nauki…</button>
      )}
      <Sheet open={confirmExclude} onClose={() => setConfirmExclude(false)} title="Wyrzucić kartę z nauki?">
        <p className="sheet-text">
          „<strong>{question.question}</strong>” przestanie pojawiać się w tym trybie. Znajdziesz ją na liście
          Wyrzucone i możesz ją przywrócić do kontenera 1.
        </p>
        <div className="sheet-actions">
          <button className="btn" onClick={() => setConfirmExclude(false)}>Anuluj</button>
          <button className="btn danger-solid" onClick={exclude}>Wyrzuć</button>
        </div>
      </Sheet>
      {/* Komunikat przyklejony do przycisku na dole - nalezy do "Dalej", nie do tresci zadania */}
      <div className="quiz-footer">
        {nudge && !quiz.answered && (
          <div className="feedback nudge" role="status">Dopasuj wszystkie pary, zanim przejdziesz dalej</div>
        )}
        <Feedback
          visible={quiz.answered}
          wasCorrect={quiz.wasCorrect}
          correctText={correctAnswerText(question)}
          message={cheer}
          translation={question.translation}
        />
        {autoSubmits(question) ? (
          // Pary: "Dalej" zawsze widoczne; nieaktywne do dopasowania wszystkich par (klik pokazuje podpowiedz)
          <button
            className={`submit ${quiz.answered ? 'active' : ''}`}
            aria-disabled={!quiz.answered}
            onClick={quiz.answered ? quiz.submit : showNudge}
          >
            Dalej
          </button>
        ) : (
          <button
            className={`submit ${quiz.answered || hasAnswer(quiz.answer) ? 'active' : ''}`}
            disabled={!quiz.answered && !hasAnswer(quiz.answer)}
            onClick={quiz.submit}
          >
            {quiz.answered ? 'Dalej' : 'Sprawdź'}
          </button>
        )}
      </div>
    </>
  )
}
