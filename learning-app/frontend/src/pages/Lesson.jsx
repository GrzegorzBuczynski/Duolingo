import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useBack } from '../hooks/useBack'
import { getLesson } from '../api/contentApi'
import { saveProgress } from '../api/progressApi'
import { loadQuizTypes } from '../state/settings'
import AppShell from '../components/layout/AppShell'
import SessionBar from '../components/layout/SessionBar'
import QuizView from '../components/quiz/QuizView'

export default function Lesson() {
  const { courseId, lessonId } = useParams()
  const [lesson, setLesson] = useState(null)
  const [error, setError] = useState('')
  const exit = useBack(`/c/${courseId}/path`)

  useEffect(() => {
    setLesson(null)
    setError('')
    getLesson(courseId, lessonId)
      .then(setLesson)
      .catch(() => setError('Nie udało się pobrać lekcji.'))
  }, [courseId, lessonId])

  // Typy zadan wybiera uzytkownik w Profil > Ustawienia
  const questions = useMemo(
    () => (lesson ? lesson.questions.filter((q) => loadQuizTypes().includes(q.type)) : []),
    [lesson],
  )

  const save = useCallback((result) => {
    saveProgress(courseId, lessonId, true, result.accuracy)
      .catch((e) => console.error('Nie udało się zapisać postępu', e))
  }, [courseId, lessonId])

  const topbar = <SessionBar title={lesson?.lessonTitle || 'Lekcja'} onClose={exit} />

  return (
    <AppShell variant="session" topbar={topbar}>
      {error && <p className="error-text">{error}</p>}
      {!lesson && !error && <p className="empty">Ładowanie...</p>}
      {lesson && questions.length === 0 && (
        <p className="empty">
          Wszystkie typy zadań z tej lekcji są wyłączone. Włącz je w <Link to="/profile/settings">Profil › Ustawienia</Link>.
        </p>
      )}
      {lesson && questions.length > 0 && (
        <QuizView
          key={lessonId}
          questions={questions}
          onComplete={save}
          onExit={exit}
          exitLabel="← Wróć"
          restartLabel="Powtórz lekcję"
        />
      )}
    </AppShell>
  )
}
