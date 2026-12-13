import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useBack } from '../hooks/useBack'
import { useLessonProgress } from '../state/courses'
import CoursePage from '../components/layout/CoursePage'
import { PageBar } from '../components/layout/SessionBar'
import { plural } from '../utils/plural'

// read - czytanie ze sluchaniem; listen - Sluchanie (skladanie uslyszanego zdania z kafelkow)
const MODES = {
  read: { label: 'Opowieści', hint: 'Czytaj i słuchaj. Dotknij słowa, żeby zobaczyć tłumaczenie.', path: '' },
  listen: { label: 'Słuchanie', hint: 'Posłuchaj zdania i ułóż je z kafelków.', path: '/listen' },
}

/** Identyfikator postepu Sluchania opowiesci (czytanie zapisuje sie pod samym id opowiesci). */
export const listeningId = (storyId) => `${storyId}#sluchanie`

function StoriesList({ course, mode }) {
  const navigate = useNavigate()
  const { progress } = useLessonProgress()
  const done = (id) => progress?.[course.id]?.[mode === 'listen' ? listeningId(id) : id]?.completed
  if (!course.stories?.length) return <p className="empty">Ten kurs nie ma jeszcze opowieści.</p>
  return (
    <div className="stack">
      <p className="hint">{MODES[mode].hint}</p>
      {course.stories.map((s) => (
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
  return (
    <CoursePage topbar={<PageBar title={MODES[mode].label} onBack={back} />}>
      {(course) => <StoriesList key={course.id + mode} course={course} mode={mode} />}
    </CoursePage>
  )
}
