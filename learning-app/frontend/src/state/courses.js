import { useEffect, useState } from 'react'
import { getCourses } from '../api/contentApi'
import { getProgress, toProgressMap } from '../api/progressApi'

const LAST_COURSE_KEY = 'mojelingo_last_course'

// Katalog kursow nie zmienia sie w trakcie dzialania aplikacji - jedno zapytanie na sesje
let coursesPromise = null

function fetchCoursesOnce() {
  if (!coursesPromise) {
    coursesPromise = getCourses().catch((e) => {
      coursesPromise = null
      throw e
    })
  }
  return coursesPromise
}

export function useCourses() {
  const [courses, setCourses] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    fetchCoursesOnce()
      .then((data) => alive && setCourses(data))
      .catch(() => alive && setError('Nie udało się pobrać kursów. Sprawdź, czy backend działa.'))
    return () => {
      alive = false
    }
  }, [])

  return { courses, error }
}

/** Kurs z adresu + lista kursow; course === undefined gdy id nie istnieje. */
export function useCourse(courseId) {
  const { courses, error } = useCourses()
  const course = courses?.find((c) => c.id === courseId)
  return { courses, course, loading: !courses && !error, error }
}

export function useLessonProgress() {
  const [progress, setProgress] = useState(null)

  function reload() {
    getProgress()
      .then((list) => setProgress(toProgressMap(list)))
      .catch(() => setProgress({}))
  }

  useEffect(reload, [])
  return { progress, reload }
}

export function flatLessons(course) {
  return course.path.flatMap((unit) => unit.lessons)
}

/** Pozycja sciezki to lekcja albo opowiesc (kind "story" - czytanie, postep pod ID opowiesci). */
export const isStoryItem = (lesson) => lesson.kind === 'story'

/** Adres pozycji sciezki; state z tytulem - ekran opowiesci pokazuje go przed pobraniem tresci. */
export function pathItemRoute(courseId, lesson) {
  return isStoryItem(lesson)
    ? [`/c/${courseId}/stories/${lesson.id}`, { state: { title: lesson.title } }]
    : [`/c/${courseId}/lesson/${lesson.id}`]
}

/** Pierwsza nieukonczona lekcja sciezki (null gdy wszystko ukonczone). */
export function nextLesson(course, progress) {
  return flatLessons(course).find((l) => !progress?.[course.id]?.[l.id]?.completed) ?? null
}

export function rememberCourse(courseId) {
  try {
    localStorage.setItem(LAST_COURSE_KEY, courseId)
  } catch (e) {
    // brak localStorage - nawigacja i tak dziala przez przekierowanie z "/"
  }
}

export function lastCourseId() {
  try {
    return localStorage.getItem(LAST_COURSE_KEY)
  } catch (e) {
    return null
  }
}

/** Kolektor - talia zbiorcza z kart swoich podgrup (parts: ID talii); jego karty sa juz w podgrupach. */
export const isCollector = (deck) => Array.isArray(deck.parts)

/** Talie bez kolektorow - kazda karta kursu raz (sumy slow i statystyk). */
export const subgroups = (course) => course.decks.filter((d) => !isCollector(d))
