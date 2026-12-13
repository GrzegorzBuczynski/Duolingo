import { useEffect, useState } from 'react'
import { TRACKS, getCourseStats } from '../api/flashcardsApi'
import { flatLessons, subgroups, useCourses, useLessonProgress } from '../state/courses'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'
import BoxButtons from '../components/flashcards/BoxButtons'
import { loadCapacity } from '../state/settings'

// Sumy z podgrup (kazda karta kursu raz; kolektory to te same karty). K1 bez planowanego dopelnienia.
function totals(course, deckStats) {
  const all = subgroups(course).map((d) => deckStats?.[d.id]).filter(Boolean)
  const boxes = { 1: 0, 2: 0, 3: 0, 4: 0 }
  all.forEach((s) => [1, 2, 3, 4].forEach((b) => { boxes[b] += s.boxes[b] ?? 0 }))
  const sum = (key) => all.reduce((acc, s) => acc + (s[key] ?? 0), 0)
  boxes[1] -= sum('refill')
  const learning = [1, 2, 3, 4].reduce((acc, b) => acc + boxes[b], 0)
  return { boxes, learning, fresh: sum('newCards') + sum('refill'), excluded: sum('excluded') }
}

function CourseStats({ course, progress, deckStats, typeStats }) {
  const lessons = flatLessons(course)
  const done = lessons.filter((l) => progress?.[course.id]?.[l.id]?.completed)
  const accuracy = done.length
    ? Math.round(done.reduce((acc, l) => acc + progress[course.id][l.id].accuracy, 0) / done.length)
    : null
  const cards = course.decks.length ? totals(course, deckStats) : null
  const typing = course.decks.length && typeStats ? totals(course, typeStats) : null

  return (
    <section className="stat-card">
      <h2><span aria-hidden="true">{course.icon}</span> {course.name}</h2>
      {lessons.length > 0 && (
        <div className="stat-row">
          <span>Ścieżka</span>
          <strong>{done.length}/{lessons.length} lekcji{accuracy !== null && ` · śr. ${accuracy}%`}</strong>
        </div>
      )}
      {cards && (
        <>
          <div className="stat-row">
            <span>Fiszki</span>
            <strong>{cards.learning} w nauce · {cards.fresh} nowych{cards.excluded > 0 && ` · ${cards.excluded} wyrzuconych`}</strong>
          </div>
          <BoxButtons boxes={cards.boxes} compact />
        </>
      )}
      {typing && typing.learning > 0 && (
        <>
          <div className="stat-row">
            <span>Wpisywanie</span>
            <strong>{typing.learning} w nauce · {typing.fresh} nowych</strong>
          </div>
          <BoxButtons boxes={typing.boxes} compact />
        </>
      )}
      {!deckStats && course.decks.length > 0 && <p className="hint">Ładowanie fiszek...</p>}
    </section>
  )
}

export default function Stats() {
  const { courses, error } = useCourses()
  const { progress } = useLessonProgress()
  const [stats, setStats] = useState({})
  const [typeStats, setTypeStats] = useState({})

  useEffect(() => {
    if (!courses) return
    courses.filter((c) => c.decks.length).forEach((c) => {
      getCourseStats(c.id, loadCapacity()).then((s) => setStats((prev) => ({ ...prev, [c.id]: s }))).catch(() => {})
      getCourseStats(c.id, loadCapacity(), TRACKS.type)
        .then((s) => setTypeStats((prev) => ({ ...prev, [c.id]: s }))).catch(() => {})
    })
  }, [courses])

  return (
    <AppShell topbar={<PageBar title="Postęp" />}>
      {error && <p className="error-text">{error}</p>}
      {!courses && !error && <p className="empty">Ładowanie...</p>}
      <div className="stack">
        {courses?.map((course) => (
          <CourseStats key={course.id} course={course} progress={progress} deckStats={stats[course.id]}
            typeStats={typeStats[course.id]} />
        ))}
      </div>
    </AppShell>
  )
}
