import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getVerbs } from '../api/contentApi'
import { useBack } from '../hooks/useBack'
import { loadPathView, savePathView } from '../state/pathView'
import CoursePage from '../components/layout/CoursePage'
import LevelFilter from '../components/layout/LevelFilter'
import { PageBar } from '../components/layout/SessionBar'
import { plural } from '../utils/plural'

let lastOpened = null // czasownik, z ktorego wracamy - lista przewija sie do niego

function VerbsList({ courseId, verbs }) {
  const navigate = useNavigate()
  const last = useRef(null)

  useEffect(() => {
    last.current?.scrollIntoView({ block: 'center' })
  }, [])

  return (
    <div className="stack">
      <p className="hint">Dotknij czasownika, żeby zobaczyć jego odmianę w czasach.</p>
      {verbs.map((v) => (
        <button key={v.id} ref={v.id === lastOpened ? last : null} className="deck-main story-item"
          onClick={() => {
            lastOpened = v.id
            navigate(`/c/${courseId}/verbs/${v.id}`)
          }}>
          <span className="deck-title">
            <strong><span className="level lead">{v.level}</span>{v.text}</strong>
            <small>{v.translation}</small>
          </span>
        </button>
      ))}
    </div>
  )
}

/** Tryb Czasowniki: lista wedlug poziomow; na poczatku widoczny tylko najlatwiejszy (czasownikow jest duzo). */
export default function VerbsPage() {
  const { courseId } = useParams()
  const back = useBack(`/c/${courseId}`)
  const [verbs, setVerbs] = useState(null)
  const [error, setError] = useState('')
  const [chosen, setChosen] = useState(() => loadPathView(courseId).hiddenVerbLevels)

  useEffect(() => {
    let alive = true
    getVerbs(courseId).then((v) => alive && setVerbs(v)).catch(() => alive && setError('Nie udało się pobrać czasowników.'))
    return () => { alive = false }
  }, [courseId])

  const names = [...new Set((verbs ?? []).map((v) => v.level))]
  const hidden = chosen ?? names.slice(1)
  const levels = names.map((level) => ({
    level, note: plural(verbs.filter((v) => v.level === level).length, 'czasownik', 'czasowniki', 'czasowników'),
  }))
  const visible = (verbs ?? []).filter((v) => !hidden.includes(v.level))

  function filter(list) {
    setChosen(list)
    savePathView(courseId, { hiddenVerbLevels: list })
  }

  const topbar = (
    <PageBar title="Czasowniki" onBack={back}
      end={levels.length > 1 && <LevelFilter levels={levels} hidden={hidden} onChange={filter} />} />
  )
  return (
    <CoursePage topbar={topbar}>
      {() => {
        if (error) return <p className="error-text">{error}</p>
        if (!verbs) return <p className="empty">Ładowanie...</p>
        if (!verbs.length) return <p className="empty">Ten kurs nie ma jeszcze czasowników.</p>
        if (!visible.length) return <p className="empty">Żaden poziom nie jest zaznaczony. Wybierz poziomy przyciskiem u góry.</p>
        return <VerbsList courseId={courseId} verbs={visible} />
      }}
    </CoursePage>
  )
}
