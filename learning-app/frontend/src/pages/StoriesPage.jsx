import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useBack } from '../hooks/useBack'
import { useLessonProgress } from '../state/courses'
import { loadPathView, savePathView, visibleStories } from '../state/pathView'
import CoursePage from '../components/layout/CoursePage'
import LevelFilter from '../components/layout/LevelFilter'
import { PageBar } from '../components/layout/SessionBar'
import { plural } from '../utils/plural'

// read - czytanie ze sluchaniem; listen - Sluchanie (skladanie uslyszanego zdania z kafelkow)
const MODES = {
  read: { label: 'Opowieści', hint: 'Czytaj i słuchaj. Dotknij słowa, żeby zobaczyć tłumaczenie.', path: '' },
  listen: { label: 'Słuchanie', hint: 'Posłuchaj zdania i ułóż je z kafelków.', path: '/listen' },
}

/** Identyfikator postepu Sluchania opowiesci (czytanie zapisuje sie pod samym id opowiesci). */
export const listeningId = (storyId) => `${storyId}#sluchanie`

function isDone(progress, course, mode, id) {
  return Boolean(progress?.[course.id]?.[mode === 'listen' ? listeningId(id) : id]?.completed)
}

/** Poziomy opowiesci kursu z postepem (lista jest posortowana od najlatwiejszych). */
function storyLevels(course, mode, progress) {
  const stories = course.stories ?? []
  return [...new Set(stories.map((s) => s.level).filter(Boolean))].map((level) => {
    const items = stories.filter((s) => s.level === level)
    return { level, total: items.length, done: items.filter((s) => isDone(progress, course, mode, s.id)).length }
  })
}

function StoriesList({ course, mode, hidden, progress }) {
  const navigate = useNavigate()
  const done = (id) => isDone(progress, course, mode, id)
  const stories = visibleStories(course, hidden)
  if (!course.stories?.length) return <p className="empty">Ten kurs nie ma jeszcze opowieści.</p>
  if (!stories.length) return <p className="empty">Żaden poziom nie jest zaznaczony. Wybierz poziomy przyciskiem u góry.</p>
  return (
    <div className="stack">
      <p className="hint">{MODES[mode].hint}</p>
      {stories.map((s) => (
        <button key={s.id} className={`deck-main story-item ${done(s.id) ? 'done' : ''}`}
          onClick={() => navigate(`/c/${course.id}/stories/${s.id}${MODES[mode].path}`, { state: { title: s.title } })}>
          <span className="deck-title">
            <strong>{s.level && <span className="level lead">{s.level}</span>}{s.title}</strong>
            <small>{done(s.id) ? '✓ ' : ''}{plural(s.sentenceCount, 'zdanie', 'zdania', 'zdań')}</small>
          </span>
        </button>
      ))}
    </div>
  )
}

export default function StoriesPage() {
  const { courseId } = useParams()
  const [params] = useSearchParams()
  const mode = MODES[params.get('mode')] ? params.get('mode') : 'read'
  const back = useBack(`/c/${courseId}`)
  const { progress } = useLessonProgress()
  const [hidden, setHidden] = useState(() => loadPathView(courseId).hiddenStoryLevels ?? [])

  function filter(levels) {
    setHidden(levels)
    savePathView(courseId, { hiddenStoryLevels: levels })
  }

  function topbar(course) {
    const levels = course ? storyLevels(course, mode, progress) : []
    return (
      <PageBar title={MODES[mode].label} onBack={back}
        end={levels.length > 1 && <LevelFilter levels={levels} hidden={hidden} onChange={filter} />} />
    )
  }

  return (
    <CoursePage topbar={topbar}>
      {(course) => <StoriesList key={course.id + mode} course={course} mode={mode} hidden={hidden} progress={progress} />}
    </CoursePage>
  )
}
