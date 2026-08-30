import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStats } from '../../api/flashcardsApi'

function formatBoxes(stats) {
  if (!stats) return 'Lista 1: ... | 2: ... | 3: ... | 4: ...'
  return [1, 2, 3, 4, 5].map((b) => `L${b}: ${stats.boxes[b] ?? 0}`).join(' | ')
}

export default function DeckList({ courseId, decks }) {
  const navigate = useNavigate()
  const [stats, setStats] = useState({})

  useEffect(() => {
    Promise.all(decks.map((d) => getStats(courseId, d.id).then((s) => [d.id, s])))
      .then((pairs) => setStats(Object.fromEntries(pairs)))
      .catch(() => {})
  }, [courseId, decks])

  return (
    <div className="course-list">
      {decks.map((deck) => (
        <div
          key={deck.id}
          className="course-item"
          onClick={() => navigate(`/flashcards/${courseId}/${deck.id}`, { state: { title: deck.title } })}
        >
          <div>🗂️ {deck.title}</div>
          <small>{formatBoxes(stats[deck.id])}</small>
        </div>
      ))}
    </div>
  )
}
