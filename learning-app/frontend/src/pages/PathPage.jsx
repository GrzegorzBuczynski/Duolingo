import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { flatLessons, isStoryItem, nextLesson, pathItemRoute, useLessonProgress } from '../state/courses'
import CoursePage from '../components/layout/CoursePage'

// Zygzak sciezki: przesuniecie wezla zalezne od pozycji w calej sciezce
const OFFSETS = ['', 'shift-l', '', 'shift-r']

function PathContent({ course }) {
  const navigate = useNavigate()
  const { progress } = useLessonProgress()
  const currentRef = useRef(null)
  const next = progress ? nextLesson(course, progress) : null

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' })
  }, [progress, next?.id])

  if (!progress) return <p className="empty">Ładowanie ścieżki...</p>
  if (!course.path.length) return <p className="empty">Ten kurs nie ma jeszcze ścieżki lekcji.</p>

  const lessons = flatLessons(course)
  const nextIndex = next ? lessons.indexOf(next) : lessons.length
  const prog = (lesson) => progress[course.id]?.[lesson.id]

  return (
    <div className="path">
      {course.path.map((unit) => {
        const done = unit.lessons.filter((l) => prog(l)?.completed).length
        return (
          <section key={unit.id} className="unit">
            <header className="unit-head">
              <strong>{unit.title}</strong>
              <span className={done === unit.lessons.length ? 'unit-done' : ''}>{done}/{unit.lessons.length}</span>
            </header>
            <div className="unit-nodes">
              {unit.lessons.map((lesson) => {
                const index = lessons.indexOf(lesson)
                const p = prog(lesson)
                const state = p?.completed ? 'done' : index === nextIndex ? 'current' : index < nextIndex ? 'open' : 'locked'
                const locked = state === 'locked'
                return (
                  <button
                    key={lesson.id}
                    ref={state === 'current' ? currentRef : undefined}
                    className={`path-node ${state} ${OFFSETS[index % OFFSETS.length]}`}
                    disabled={locked}
                    onClick={() => navigate(...pathItemRoute(course.id, lesson))}
                  >
                    <span className="path-circle">{p?.completed ? '✓' : state === 'current' ? '▶' : isStoryItem(lesson) ? '📖' : index + 1}</span>
                    <span className="path-label">
                      {lesson.title}
                      {p?.completed && !isStoryItem(lesson) && <small>{p.accuracy}%</small>}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export default function PathPage() {
  return <CoursePage>{(course) => <PathContent key={course.id} course={course} />}</CoursePage>
}
