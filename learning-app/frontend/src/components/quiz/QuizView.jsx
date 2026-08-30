import { useNavigate } from 'react-router-dom'
import { saveProgress } from '../../api/progressApi'
import { loadQuizTypes } from '../../state/settings'
import { useQuiz } from '../../hooks/useQuiz'
import { correctAnswerText, hasAnswer } from './quizLogic'
import QuizHeader from './QuizHeader'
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
    alert(`Ukończono lekcję! Twój wynik: ${accuracy}%`)
    navigate('/')
  }

  const quiz = useQuiz(questions, finish)
  const question = questions[quiz.index]

  if (!question) {
    return (
      <div id="quizView">
        <QuizHeader title={lesson.lessonTitle} progressPercent={0} onBack={() => navigate('/')} />
        <p>Brak pytań dla wybranych typów. Włącz je w zakładce 🎯.</p>
      </div>
    )
  }

  return (
    <div id="quizView">
      <QuizHeader title={lesson.lessonTitle} progressPercent={quiz.percent} onBack={() => navigate('/')} />
      <p className="question">{question.question}</p>
      <AnswerArea key={quiz.index} question={question} locked={quiz.answered} onAnswer={quiz.setAnswer} />
      <Feedback visible={quiz.answered} wasCorrect={quiz.wasCorrect} correctText={correctAnswerText(question)} />
      <button
        className={`submit ${quiz.answered || hasAnswer(quiz.answer) ? 'active' : ''}`}
        disabled={!quiz.answered && !hasAnswer(quiz.answer)}
        onClick={quiz.submit}
      >
        {quiz.answered ? 'Dalej' : 'Sprawdź'}
      </button>
    </div>
  )
}
