import { useEffect } from 'react'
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

  async function finish(accuracy) {
    try {
      await saveProgress(courseId, lessonId, true, accuracy)
    } catch (e) {
      console.error('Nie udało się zapisać postępu', e)
    }
    alert(`Ukończono lekcję! Poprawność z pierwszego podejścia: ${accuracy}%`)
    navigate('/')
  }

  const quiz = useQuiz(questions, finish)

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Enter' && (quiz.answered || hasAnswer(quiz.answer))) quiz.submit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [quiz.answered, quiz.answer, quiz.submit])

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
