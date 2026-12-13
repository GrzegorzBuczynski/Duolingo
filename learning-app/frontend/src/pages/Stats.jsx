import { useEffect, useState } from 'react'
import { TRACKS, getCourseStats } from '../api/flashcardsApi'
import { flatLessons, isStoryItem, lastCourseId, subgroups, useCourses, useLessonProgress } from '../state/courses'
import StreakCard from '../components/stats/StreakCard'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'
import { loadCapacity } from '../state/settings'
import { plural } from '../utils/plural'

/**
 * Slowa kursu wg kontenerow (sumy z podgrup - kazde slowo raz; kolektory to te same karty):
 * known - ostatni kontener, learning - wczesniejsze (bez planowanego dopelnienia K1), fresh - jeszcze nie w nauce.
 */
function words(course, deckStats) {
  const all = subgroups(course).map((d) => deckStats?.[d.id]).filter(Boolean)
  const sum = (pick) => all.reduce((acc, s) => acc + pick(s), 0)
  const refill = sum((s) => s.refill ?? 0)
  return {
    total: sum((s) => s.total),
    known: sum((s) => s.boxes[4] ?? 0),
    learning: sum((s) => (s.boxes[1] ?? 0) + (s.boxes[2] ?? 0) + (s.boxes[3] ?? 0)) - refill,
    fresh: sum((s) => s.newCards) + refill,
  }
}

// "1 slowo jest", "2 slowa sa", "5 slow jest"
function isAre(n) {
  const tens = n % 100
  const units = n % 10
  return units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? 'są' : 'jest'
}

function Summary({ course, progress, cards, typing }) {
  const lessons = flatLessons(course).filter((l) => !isStoryItem(l)) // opowiesci liczone osobno
  const done = lessons.filter((l) => progress?.[course.id]?.[l.id]?.completed).length
  const hasWords = course.decks.length > 0
  const stories = course.stories ?? []
  const listened = stories.filter((s) => progress?.[course.id]?.[s.id]?.completed).length
  return (
    <section className="stat-card summary">
      <h2><span aria-hidden="true">{course.icon}</span> {course.name}</h2>
      {hasWords && !cards && <p className="hint">Liczę słowa...</p>}
      {cards && (
        <ul className="summary-list">
          <li>Umiesz już <strong>{plural(cards.known, 'słowo', 'słowa', 'słów')}</strong>.</li>
          {typing && (
            <li>
              Potrafisz poprawnie wpisać <strong>{typing.known}</strong> na {plural(cards.total, 'słowo', 'słowa', 'słów')}.
            </li>
          )}
          <li>
            <strong>{plural(cards.learning, 'słowo', 'słowa', 'słów')}</strong> {isAre(cards.learning)} w trakcie nauki.
          </li>
          <li>Przed tobą <strong>{plural(cards.fresh, 'nowe słowo', 'nowe słowa', 'nowych słów')}</strong> w tym kursie.</li>
        </ul>
      )}
      {stories.length > 0 && (
        <p className="summary-path">
          Przesłuchane opowieści: <strong>{listened}</strong> z {stories.length}.
        </p>
      )}
      {lessons.length > 0 && (
        <p className="summary-path">
          W ścieżce tego kursu masz za sobą <strong>{done}</strong> z {lessons.length} lekcji
          ({Math.round((done / lessons.length) * 100)}%).
        </p>
      )}
      {!hasWords && !stories.length && lessons.length === 0 && <p className="hint">Ten kurs jest w przygotowaniu.</p>}
    </section>
  )
}

/** Postep aktualnego kursu (ostatnio wybranego na Nauce/Sciezce) - kilka zdan zamiast tabel i kontenerow. */
export default function Stats() {
  const { courses, error } = useCourses()
  const { progress } = useLessonProgress()
  const [cards, setCards] = useState(null)
  const [typing, setTyping] = useState(null)
  const course = courses?.find((c) => c.id === lastCourseId()) ?? courses?.[0]

  useEffect(() => {
    if (!course?.decks.length) return
    getCourseStats(course.id, loadCapacity()).then((s) => setCards(words(course, s))).catch(() => {})
    getCourseStats(course.id, loadCapacity(), TRACKS.type).then((s) => setTyping(words(course, s))).catch(() => {})
  }, [course])

  return (
    <AppShell topbar={<PageBar title="Postęp" />}>
      {error && <p className="error-text">{error}</p>}
      <StreakCard />
      {!courses && !error && <p className="empty">Ładowanie...</p>}
      {course && <Summary course={course} progress={progress} cards={cards} typing={typing} />}
    </AppShell>
  )
}
