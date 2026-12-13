import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getUserMe, saveLastCourse } from '../../api/userApi'
import { flatLessons, rememberCourse, subgroups } from '../../state/courses'
import { plural } from '../../utils/plural'
import Sheet from './Sheet'

function summary(course) {
  const parts = []
  const lessons = flatLessons(course).length
  if (lessons) parts.push(plural(lessons, 'lekcja', 'lekcje', 'lekcji'))
  const words = subgroups(course).reduce((sum, d) => sum + (d.cardCount ?? 0), 0)
  if (words) parts.push(plural(words, 'słowo', 'słowa', 'słów'))
  return parts.join(' · ') || 'w przygotowaniu'
}

/** Chip z flaga i nazwa kursu w topbarze; arkusz z lista kursow: najpierw rozpoczete, potem pozostale. */
export default function CourseSwitcher({ courses, current }) {
  const [open, setOpen] = useState(false)
  const [started, setStarted] = useState([])
  const navigate = useNavigate()
  const { pathname } = useLocation()

  // Rozpoczete = z postepem (fiszki albo lekcje); odswiezane przy kazdym otwarciu arkusza
  useEffect(() => {
    if (!open) return
    let alive = true
    getUserMe()
      .then((me) => alive && setStarted(me.startedCourses ?? []))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [open])

  const isStarted = (c) => c.id === current?.id || started.includes(c.id)
  const groups = [
    { title: 'Rozpoczęte', list: (courses ?? []).filter(isStarted) },
    { title: 'Pozostałe kursy', list: (courses ?? []).filter((c) => !isStarted(c)) },
  ].filter((g) => g.list.length)

  function select(id) {
    setOpen(false)
    if (id === current?.id) return
    rememberCourse(id)
    saveLastCourse(id).catch(() => {})
    navigate(pathname.endsWith('/path') ? `/c/${id}/path` : `/c/${id}`)
  }

  return (
    <>
      <button className="course-chip" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className="course-chip-icon">{current?.icon}</span>
        <span>{current?.name ?? 'Wybierz kurs'}</span>
        <span className="course-chip-caret" aria-hidden="true">▾</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Twoje kursy">
        {groups.map((group) => (
          <section key={group.title} className="course-group">
            {groups.length > 1 && <h3 className="section-label">{group.title}</h3>}
            <div className="course-rows">
              {group.list.map((course) => (
                <button
                  key={course.id}
                  className={`course-row ${course.id === current?.id ? 'active' : ''}`}
                  onClick={() => select(course.id)}
                >
                  <span className="course-row-icon">{course.icon}</span>
                  <span className="course-row-text">
                    <strong>{course.name}</strong>
                    <small>{summary(course)}</small>
                  </span>
                  {course.id === current?.id && <span className="course-row-check">✓</span>}
                </button>
              ))}
            </div>
          </section>
        ))}
      </Sheet>
    </>
  )
}
