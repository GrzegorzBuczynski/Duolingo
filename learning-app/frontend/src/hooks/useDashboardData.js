import { useEffect, useState } from 'react'
import { getCourses } from '../api/contentApi'
import { getProgress, toProgressMap } from '../api/progressApi'
import { getUserMe } from '../api/userApi'

function pickInitialCourse(coursesData, me) {
  const saved = me?.lastCourseId
  if (saved && coursesData.some((c) => c.id === saved)) return saved
  return coursesData[0]?.id ?? null
}

export function useDashboardData() {
  const [courses, setCourses] = useState([])
  const [progress, setProgress] = useState({})
  const [initialCourseId, setInitialCourseId] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getCourses(), getProgress(), getUserMe()])
      .then(([coursesData, progressList, me]) => {
        setCourses(coursesData)
        setProgress(toProgressMap(progressList))
        setInitialCourseId(pickInitialCourse(coursesData, me))
      })
      .catch(() => setError('Błąd ładowania danych z backendu!'))
  }, [])

  function reloadProgress() {
    getProgress().then((list) => setProgress(toProgressMap(list)))
  }

  return { courses, progress, initialCourseId, error, reloadProgress }
}
