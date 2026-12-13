import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getCourseStats } from '../api/flashcardsApi'
import CoursePage from '../components/layout/CoursePage'
import BoxButtons from '../components/flashcards/BoxButtons'
import { plural } from '../utils/plural'
import { loadCapacity } from '../state/settings'
import { loadPins, savePins } from '../state/pins'
import { useBack } from '../hooks/useBack'
import { PageBar } from '../components/layout/SessionBar'

// boxes - tryb korzysta z kontenerow (fiszki i pary przesuwaja karty miedzy kontenerami)
const MODES = {
  cards: { label: 'Fiszki', hint: 'Wybierz kontener do nauki', boxes: true },
  pairs: { label: 'Pary', hint: 'Wybierz kontener do nauki', boxes: true },
  type: { label: 'Wpisywanie', hint: 'Wybierz talię do ćwiczenia', boxes: false },
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 3l6 6-3 1-3.5 3.5L14 18l-2-2-5 5-1-1 5-5-2-2 4.5-.5L17 9z" />
    </svg>
  )
}

/**
 * Wiersz talii. full - z kontenerami (talia podstawowa i przypiete), inaczej zwiezly (lista "Wiecej talii").
 * onTogglePin - przycisk pinezki; tylko na rozwinietej liscie (gorna czesc jest bez pinezek).
 */
function DeckRow({ course, deck, mode, stats, full, pinned, onTogglePin }) {
  const navigate = useNavigate()
  const open = (box) => navigate(`/c/${course.id}/decks/${deck.id}/${mode}${box ? `?box=${box}` : ''}`,
    { state: { title: deck.title } })
  const showBoxes = full && MODES[mode].boxes && stats && stats.newCards < stats.total
  return (
    <div className={`deck-row ${full ? '' : 'compact'}`}>
      <div className="deck-line">
        <button className="deck-main" onClick={() => open(null)}>
          <span className="deck-title">
            <strong>{deck.title}</strong>
            <small>{plural(deck.cardCount ?? 0, 'słowo', 'słowa', 'słów')}</small>
          </span>
          {MODES[mode].boxes && stats && (
            <span className="deck-today">
              {stats.remaining > 0 && <span className="pill due">do nauki: {stats.remaining}</span>}
              {stats.newCards > 0 && <span className="pill">nowe: {stats.newCards}</span>}
              {stats.excluded > 0 && <span className="pill">wyrzucone: {stats.excluded}</span>}
            </span>
          )}
        </button>
        {onTogglePin && (
          <button
            className={`pin-btn ${pinned ? 'on' : ''}`}
            aria-pressed={pinned}
            aria-label={pinned ? `Odepnij talię ${deck.title}` : `Przypnij talię ${deck.title} pod podstawowymi kontenerami`}
            onClick={onTogglePin}
          >
            <PinIcon />
          </button>
        )}
      </div>
      {showBoxes && <BoxButtons boxes={stats.boxes} compact onSelect={open} />}
      {full && mode === 'cards' && stats?.excluded > 0 && (
        <Link className="deck-excluded" to={`/c/${course.id}/decks/${deck.id}/excluded`} state={{ title: deck.title }}>
          Wyrzucone ({stats.excluded})
        </Link>
      )}
    </div>
  )
}

function DecksContent({ course, mode }) {
  const [stats, setStats] = useState(null)
  // Przy pierwszym wejsciu w kurs przypieta jest pierwsza talia
  const [pins, setPins] = useState(() => loadPins(course.id, course.decks.slice(0, 1).map((d) => d.id)))
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    getCourseStats(course.id, loadCapacity()).then(setStats).catch(() => setStats({}))
  }, [course.id])

  if (!course.decks.length) return <p className="empty">Ten kurs nie ma jeszcze talii.</p>

  function togglePin(deckId) {
    const next = pins.includes(deckId) ? pins.filter((id) => id !== deckId) : [...pins, deckId]
    if (next.length === 0) setExpanded(true) // lista zostaje otwarta, gdy uzytkownik zacznie przypinac od nowa
    setPins(next)
    savePins(course.id, next)
  }

  // Na wierzchu przypiete talie (w kolejnosci kursu) - bez pinezek, zeby nie odpiac niechcacy.
  // Przypinanie/odpinanie tylko na rozwinietej liscie wszystkich talii; nic nie przypiete -> lista otwarta.
  const pinned = course.decks.filter((d) => pins.includes(d.id))
  const listOpen = expanded || pinned.length === 0
  const row = (deck, extra) => (
    <DeckRow key={deck.id} course={course} deck={deck} mode={mode} stats={stats?.[deck.id]} {...extra} />
  )

  return (
    <div className="stack">
      <p className="hint">{MODES[mode].hint}</p>
      {pinned.map((deck) => row(deck, { full: true }))}
      {pinned.length === 0 && <p className="hint">Przypnij talie pinezką, a będą zawsze na wierzchu.</p>}
      {pinned.length > 0 && (
        <button className="more-toggle" aria-expanded={listOpen} onClick={() => setExpanded((e) => !e)}>
          <span>{listOpen ? 'Zwiń' : 'Wszystkie talie'} ({course.decks.length})</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      )}
      {listOpen && (
        <div className="deck-more">
          {course.decks.map((deck) => row(deck, { pinned: pins.includes(deck.id), onTogglePin: () => togglePin(deck.id) }))}
        </div>
      )}
    </div>
  )
}

/** Lista talii trybu nauki - bez przelacznika kursu; w pierwszej linii nazwa trybu i "Wroc". */
export default function DecksPage() {
  const [params] = useSearchParams()
  const { courseId } = useParams()
  const mode = MODES[params.get('mode')] ? params.get('mode') : 'cards'
  const back = useBack(`/c/${courseId}`)
  return (
    <CoursePage topbar={<PageBar title={MODES[mode].label} onBack={back} />}>
      {(course) => <DecksContent key={course.id + mode} course={course} mode={mode} />}
    </CoursePage>
  )
}
