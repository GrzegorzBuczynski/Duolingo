import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isStoryItem, pathItemRoute, useLessonProgress } from '../state/courses'
import { levelOfLesson, loadPathView, pathLevels, rememberPathItem, savePathView } from '../state/pathView'
import CoursePage from '../components/layout/CoursePage'
import LevelSwitcher from '../components/layout/LevelSwitcher'

// Zygzak sciezki: przesuniecie wezla zalezne od pozycji w widocznej czesci sciezki
const OFFSETS = ['', 'shift-l', '', 'shift-r']

/** Poziom na start: wybrany wczesniej (o ile kurs go ma), inaczej poziom pierwszej nieukonczonej lekcji, inaczej pierwszy. */
function initialLevel(course, progress) {
  const levels = pathLevels(course)
  if (!levels.length) return null
  const saved = loadPathView(course.id).level
  if (levels.includes(saved)) return saved
  const next = course.path.flatMap((u) => u.lessons).find((l) => !progress?.[course.id]?.[l.id]?.completed)
  return (next && levelOfLesson(course, next.id)) || levels[0]
}

/**
 * Sciezka kursu: dzialy wybranego poziomu (chip poziomu w topbarze), lekcje w dowolnej kolejnosci;
 * ▶ - pierwsza nieukonczona w poziomie. Po wejsciu widok przewija sie do ostatnio wybranej lekcji.
 */
function PathContent({ course, level, progress }) {
  const navigate = useNavigate()
  const targetRef = useRef(null)
  const units = useMemo(
    () => (level ? course.path.filter((u) => !u.level || u.level === level) : course.path),
    [course, level],
  )
  const lessons = units.flatMap((u) => u.lessons)
  const prog = (lesson) => progress?.[course.id]?.[lesson.id]
  const next = lessons.find((l) => !prog(l)?.completed)
  const last = loadPathView(course.id).last
  const targetId = lessons.some((l) => l.id === last) ? last : next?.id

  useEffect(() => {
    targetRef.current?.scrollIntoView({ block: 'center' })
  }, [level])

  if (!course.path.length) return <p className="empty">Ten kurs nie ma jeszcze ścieżki lekcji.</p>

  function open(lesson) {
    rememberPathItem(course, lesson.id)
    navigate(...pathItemRoute(course.id, lesson))
  }

  return (
    <div className="path">
      {units.map((unit) => {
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
                const state = p?.completed ? 'done' : lesson === next ? 'current' : 'open'
                return (
                  <button
                    key={lesson.id}
                    ref={lesson.id === targetId ? targetRef : undefined}
                    className={`path-node ${state} ${lesson.id === last ? 'last' : ''} ${OFFSETS[index % OFFSETS.length]}`}
                    onClick={() => open(lesson)}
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

/** Chip poziomu: nazwa poziomu z tytulow dzialow ("A1 · Podstawy" -> "Podstawy") i postep lekcji. */
function LevelChip({ course, level, progress, onSelect }) {
  const levels = pathLevels(course).map((code) => {
    const units = course.path.filter((u) => u.level === code)
    const items = units.flatMap((u) => u.lessons).filter((l) => !isStoryItem(l))
    const names = units.map((u) => u.title.split(' · ')[1]).filter(Boolean)
    return {
      level: code,
      name: names.length ? names.join(', ') : units.map((u) => u.title).join(', '),
      total: items.length,
      done: items.filter((l) => progress?.[course.id]?.[l.id]?.completed).length,
    }
  })
  if (levels.length < 2) return null
  return <LevelSwitcher levels={levels} current={level} onSelect={onSelect} />
}

export default function PathPage() {
  const [levels, setLevels] = useState({}) // kurs -> wybrany poziom (w tej wizycie; zapis w pathView)
  const { progress } = useLessonProgress()

  const levelOf = (course) => levels[course.id] ?? initialLevel(course, progress)
  function select(course, level) {
    savePathView(course.id, { level })
    setLevels((prev) => ({ ...prev, [course.id]: level }))
  }

  return (
    <CoursePage topbarEnd={(course) => pathLevels(course).length > 0 && (
      <LevelChip course={course} level={levelOf(course)} progress={progress} onSelect={(l) => select(course, l)} />
    )}>
      {(course) => (progress
        ? <PathContent key={course.id} course={course} level={levelOf(course)} progress={progress} />
        : <p className="empty">Ładowanie ścieżki...</p>)}
    </CoursePage>
  )
}
