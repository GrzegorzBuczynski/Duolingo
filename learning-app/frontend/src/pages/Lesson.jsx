import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useBack } from '../hooks/useBack'
import { getLesson } from '../api/contentApi'
import { saveProgress } from '../api/progressApi'
import { flatLessons, pathItemRoute, useCourse } from '../state/courses'
import { rememberPathItem } from '../state/pathView'
import { loadQuizTypes } from '../state/settings'
import AppShell from '../components/layout/AppShell'
import SessionBar from '../components/layout/SessionBar'
import QuizView from '../components/quiz/QuizView'

export default function Lesson() {
  const { courseId, lessonId } = useParams()
  const [lesson, setLesson] = useState(null)
  const [error, setError] = useState('')
  const exit = useBack(`/c/${courseId}/path`)
  const navigate = useNavigate()
  const { course } = useCourse(courseId)

  // Kolejna lekcja sciezki (null dla ostatniej); zastepuje biezaca w historii - "Wroc" prowadzi na sciezke
  const next = useMemo(() => {
    const lessons = course ? flatLessons(course) : []
    return lessons[lessons.findIndex((l) => l.id === lessonId) + 1] ?? null
  }, [course, lessonId])

  // Ostatnio wybrana pozycja sciezki - po powrocie na Sciezke widok przewija sie do niej
  useEffect(() => {
    if (course) rememberPathItem(course, lessonId)
  }, [course, lessonId])

  useEffect(() => {
    setLesson(null)
    setError('')
    getLesson(courseId, lessonId)
      .then(setLesson)
      .catch(() => setError('Nie udało się pobrać lekcji.'))
  }, [courseId, lessonId])

  // Typy zadan wybiera uzytkownik w Profil > Ustawienia
  const questions = useMemo(() => {
    const types = loadQuizTypes()
    // zdanie ze sluchu to zarazem bloki i sluchanie - wylaczenie ktoregokolwiek je pomija
    return (lesson?.questions ?? []).filter((q) => types.includes(q.type)
      && (q.type !== 'word_blocks' || !q.audio || types.includes('listening')))
  }, [lesson])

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
          restartLabel={next ? (next.kind === 'story' ? 'Następna: opowieść' : 'Następna lekcja') : 'Powtórz lekcję'}
          onRestart={next ? () => {
            if (course) rememberPathItem(course, next.id)
            const [to, opts] = pathItemRoute(courseId, next)
            navigate(to, { ...opts, replace: true })
          } : undefined}
        />
      )}
    </AppShell>
  )
}
