import { useEffect, useState } from 'react'
import { getCourses } from '../api/contentApi'
import { getProgress, toProgressMap } from '../api/progressApi'

export function useDashboardData() {
  const [courses, setCourses] = useState([])
  const [progress, setProgress] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getCourses(), getProgress()])
      .then(([coursesData, progressList]) => {
        setCourses(coursesData)
        setProgress(toProgressMap(progressList))
      })
      .catch(() => setError('Błąd ładowania danych z backendu!'))
  }, [])

  function reloadProgress() {
    getProgress().then((list) => setProgress(toProgressMap(list)))
  }

  return { courses, progress, error, reloadProgress }
}
