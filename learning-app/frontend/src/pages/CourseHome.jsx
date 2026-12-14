import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getCourseStats } from '../api/flashcardsApi'
import { flatLessons, nextLesson, pathItemRoute, subgroups, useLessonProgress } from '../state/courses'
import { rememberPathItem } from '../state/pathView'
import { loadCapacity } from '../state/settings'
import CoursePage from '../components/layout/CoursePage'
import ActivityTile from '../components/course/ActivityTile'
import { plural } from '../utils/plural'

/** Ostatnio cwiczona talia z kartami do nauki; gdy zadnej nie cwiczono - pierwsza taka w kursie. */
function pickDeck(course, stats) {
  const active = course.decks.filter((d) => stats[d.id]?.remaining > 0)
  const recent = active
    .filter((d) => stats[d.id].lastReviewedAt)
    .sort((a, b) => stats[b.id].lastReviewedAt.localeCompare(stats[a.id].lastReviewedAt))
  return recent[0] ?? active[0] ?? null
}

/** Karta "kontynuuj fiszki": biezacy przebieg talii i ile kart w nim zostalo. */
function FlashcardsCard({ course, stats, onOpen }) {
  if (!stats) return <div className="today today-loading">Sprawdzam fiszki...</div>
  const deck = pickDeck(course, stats)
  if (!deck) {
    return (
      <div className="today done">
        <small>Fiszki</small>
        <strong>Wszystkie karty wyrzucone z nauki</strong>
      </div>
    )
  }
  const s = stats[deck.id]
  return (
    <button className="today" onClick={() => onOpen(deck)}>
      <small>Fiszki · {deck.title}</small>
      <strong>{plural(s.remaining, 'karta', 'karty', 'kart')} do nauki</strong>
      <span className="today-go">{s.lastReviewedAt ? 'Kontynuuj' : 'Zacznij'}</span>
    </button>
  )
}

function ContinuePath({ course, progress, onStart, onOpenPath }) {
  const lessons = flatLessons(course)
  if (!lessons.length) return null
  if (!progress) return <div className="continue">Ładowanie ścieżki...</div>
  const next = nextLesson(course, progress)
  if (!next) {
    return (
      <button className="continue" onClick={onOpenPath}>
        <span className="continue-dot done">✓</span>
        <span className="continue-text"><strong>Ścieżka ukończona</strong><small>Powtórz dowolną lekcję</small></span>
      </button>
    )
  }
  const index = lessons.indexOf(next) + 1
  return (
    <button className="continue" onClick={() => onStart(next)}>
      <span className="continue-dot">{index}</span>
      <span className="continue-text"><strong>Kontynuuj ścieżkę</strong><small>Lekcja {index} · {next.title}</small></span>
      <span className="chev" aria-hidden="true">›</span>
    </button>
  )
}

function CourseHomeContent({ course }) {
  const navigate = useNavigate()
  const { progress } = useLessonProgress()
  const [stats, setStats] = useState(null)
  const hasDecks = course.decks.length > 0
  const stories = course.stories ?? []
  const words = subgroups(course).reduce((acc, d) => acc + (d.cardCount ?? 0), 0)

  useEffect(() => {
    setStats(null)
    if (hasDecks) getCourseStats(course.id, loadCapacity()).then(setStats).catch(() => setStats({}))
  }, [course.id, hasDecks])

  const openDeck = (deck) => navigate(`/c/${course.id}/decks/${deck.id}/cards`, { state: { title: deck.title } })
  const openDecks = (mode) => navigate(`/c/${course.id}/decks?mode=${mode}`)

  return (
    <div className="stack">
      {hasDecks && <FlashcardsCard course={course} stats={stats} onOpen={openDeck} />}
      <ContinuePath
        course={course}
        progress={progress}
        onStart={(lesson) => {
          rememberPathItem(course, lesson.id)
          navigate(...pathItemRoute(course.id, lesson))
        }}
        onOpenPath={() => navigate(`/c/${course.id}/path`)}
      />
      {(hasDecks || stories.length > 0 || course.verbCount > 0) && (
        <>
          <h2 className="section-label">Tryby nauki</h2>
          <div className="tiles">
            {hasDecks && (
              <>
                <ActivityTile icon="🗂️" title="Fiszki"
                  note={`${plural(subgroups(course).length, 'talia', 'talie', 'talii')} · ${plural(words, 'słowo', 'słowa', 'słów')}`}
                  onClick={() => openDecks('cards')} />
                <ActivityTile icon="🧩" title="Pary" note="dopasuj słowa" onClick={() => openDecks('pairs')} />
                <ActivityTile icon="⌨️" title="Wpisywanie" note="pisownia słówek" onClick={() => openDecks('type')} />
              </>
            )}
            {stories.length > 0 && (
              <>
                <ActivityTile icon="📖" title="Opowieści" note={plural(stories.length, 'opowieść', 'opowieści', 'opowieści')}
                  onClick={() => navigate(`/c/${course.id}/stories`)} />
                <ActivityTile icon="🎧" title="Słuchanie" note="ułóż usłyszane zdanie"
                  onClick={() => navigate(`/c/${course.id}/stories?mode=listen`)} />
              </>
            )}
            {course.verbCount > 0 && (
              <ActivityTile icon="🔀" title="Czasowniki" note="odmiana w czasach"
                onClick={() => navigate(`/c/${course.id}/verbs`)} />
            )}
          </div>
        </>
      )}
      {!hasDecks && !stories.length && !flatLessons(course).length && <p className="empty">Ten kurs jest jeszcze pusty.</p>}
    </div>
  )
}

export default function CourseHome() {
  return <CoursePage>{(course) => <CourseHomeContent key={course.id} course={course} />}</CoursePage>
}
