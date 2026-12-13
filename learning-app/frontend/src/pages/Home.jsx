import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getUserMe } from '../api/userApi'
import { lastCourseId, useCourses } from '../state/courses'
import AppShell from '../components/layout/AppShell'

/** "/" -> ostatni kurs uzytkownika (z serwera, potem z przegladarki, potem pierwszy). */
export default function Home() {
  const { courses, error } = useCourses()
  const [saved, setSaved] = useState(undefined)

  useEffect(() => {
    getUserMe()
      .then((me) => setSaved(me.lastCourseId ?? null))
      .catch(() => setSaved(null))
  }, [])

  if (courses && saved !== undefined) {
    const ids = courses.map((c) => c.id)
    const target = [saved, lastCourseId(), ids[0]].find((id) => id && ids.includes(id))
    if (target) return <Navigate to={`/c/${target}`} replace />
  }

  return (
    <AppShell variant="bare">
      <p className="empty">{error || (courses && courses.length === 0 ? 'Brak kursów.' : 'Ładowanie...')}</p>
    </AppShell>
  )
}
