import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getLesson } from '../api/contentApi'
import AppShell from '../components/layout/AppShell'
import QuizHeader from '../components/quiz/QuizHeader'
import QuizView from '../components/quiz/QuizView'

export default function Lesson() {
  const { courseId, lessonId } = useParams()
  const navigate = useNavigate()
  const [lesson, setLesson] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setLesson(null)
    setError('')
    getLesson(courseId, lessonId)
      .then(setLesson)
      .catch(() => setError('Błąd ładowania lekcji!'))
  }, [courseId, lessonId])

  const topbar = <QuizHeader title={lesson?.lessonTitle || 'Lekcja'} onBack={() => navigate('/')} />

  if (error) return <AppShell topbarContent={topbar}><p>{error}</p></AppShell>
  if (!lesson) return <AppShell topbarContent={topbar}><p>Ładowanie...</p></AppShell>

  return (
    <AppShell topbarContent={topbar}>
      <QuizView key={lessonId} courseId={courseId} lessonId={lessonId} lesson={lesson} />
    </AppShell>
  )
}
