import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { saveProgress } from '../../api/progressApi'
import { loadQuizTypes } from '../../state/settings'
import { useQuiz } from '../../hooks/useQuiz'
import { correctAnswerText, hasAnswer } from './quizLogic'
import AnswerArea from './AnswerArea'
import Feedback from './Feedback'

export default function QuizView({ courseId, lessonId, lesson }) {
  const navigate = useNavigate()
  const questions = lesson.questions.filter((q) => loadQuizTypes().includes(q.type))
  const quiz = useQuiz(questions)
  const savedRef = useRef(false)

  useEffect(() => {
    if (!quiz.result || savedRef.current) return
    savedRef.current = true
    saveProgress(courseId, lessonId, true, quiz.result.accuracy)
      .catch((e) => console.error('Nie udało się zapisać postępu', e))
  }, [quiz.result, courseId, lessonId])

  useEffect(() => {
    function onKey(e) {
      if (quiz.result) return
      if (e.key === 'Enter' && (quiz.answered || hasAnswer(quiz.answer))) quiz.submit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [quiz.answered, quiz.answer, quiz.submit, quiz.result])

  if (quiz.result) {
    const { accuracy, firstTry, total, repeats } = quiz.result
    return (
      <div className="lesson-complete">
        <div className="complete-icon">🎉</div>
        <h2 className="question">Lekcja ukończona!</h2>
        <div className="accuracy-badge">{accuracy}%</div>
        <p className="accuracy-label">poprawność z pierwszego podejścia</p>
        <p style={{ textAlign: 'center' }}>
          Dobre za 1. razem: <strong>{firstTry}/{total}</strong> · Dodatkowe powtórki: <strong>{repeats}</strong>
        </p>
        <div className="swipe-hints">
          <button className="btn" onClick={() => navigate('/')}>← Kursy</button>
          <button className="btn active" onClick={quiz.restart}>Powtórz lekcję</button>
        </div>
      </div>
    )
  }

  const question = quiz.current
  if (!question) return <p>Brak pytań dla wybranych typów. Włącz je w zakładce 🎯.</p>

  return (
    <>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${quiz.percent}%` }} />
      </div>
      <p className="question">{question.question}</p>
      <AnswerArea
        key={quiz.remaining + '-' + question.question}
        question={question}
        locked={quiz.answered}
        onAnswer={quiz.setAnswer}
      />
      <Feedback visible={quiz.answered} wasCorrect={quiz.wasCorrect} correctText={correctAnswerText(question)} />
      <button
        className={`submit ${quiz.answered || hasAnswer(quiz.answer) ? 'active' : ''}`}
        disabled={!quiz.answered && !hasAnswer(quiz.answer)}
        onClick={quiz.submit}
      >
        {quiz.answered ? 'Dalej' : 'Sprawdź'}
      </button>
    </>
  )
}
