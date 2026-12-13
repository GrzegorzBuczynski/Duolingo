import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { rememberCourse, useCourse } from '../../state/courses'
import AppShell from './AppShell'
import CourseSwitcher from './CourseSwitcher'

/**
 * Strona w kontekscie kursu z adresu (/c/:courseId/...): guard "jeszcze nie ma danych" i nieznanego kursu.
 * Domyslny topbar to przelacznik kursu (ekrany glowne: Nauka, Sciezka); podstrony kursu (np. lista talii)
 * podaja wlasny topbar bez przelacznika. topbarEnd(course) - dodatkowy element po prawej w linii przelacznika
 * (np. poziom na Sciezce). children dostaje gotowy kurs.
 */
export default function CoursePage({ topbar, topbarEnd, children }) {
  const { courseId } = useParams()
  const { courses, course, loading, error } = useCourse(courseId)

  useEffect(() => {
    if (course) rememberCourse(course.id)
  }, [course])

  if (!loading && !error && !course) return <Navigate to="/" replace />

  return (
    <AppShell topbar={topbar ?? (
      <>
        <CourseSwitcher courses={courses} current={course} />
        {course && topbarEnd && <span className="topbar-end">{topbarEnd(course)}</span>}
      </>
    )}>
      {error && <p className="empty">{error}</p>}
      {loading && <p className="empty">Ładowanie...</p>}
      {course && children(course)}
    </AppShell>
  )
}
