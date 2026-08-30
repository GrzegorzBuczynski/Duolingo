import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getLesson } from '../api/contentApi'
import QuizView from '../components/quiz/QuizView'

export default function Lesson() {
  const { courseId, lessonId } = useParams()
  const [lesson, setLesson] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setLesson(null)
    setError('')
    getLesson(courseId, lessonId)
      .then(setLesson)
      .catch(() => setError('Błąd ładowania lekcji!'))
  }, [courseId, lessonId])

  if (error) return <div className="container"><p>{error}</p></div>
  if (!lesson) return <div className="container"><p>Ładowanie...</p></div>

  return (
    <div className="container">
      <QuizView key={lessonId} courseId={courseId} lessonId={lessonId} lesson={lesson} />
    </div>
  )
}
