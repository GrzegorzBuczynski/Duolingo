import { useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useBack } from '../hooks/useBack'
import { getExcluded, restoreCard } from '../api/flashcardsApi'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'

/** Kontener "Wyrzucone": karty wyjete z nauki; przywrocenie = kontener 1, powtorka dzis. */
export default function ExcludedPage() {
  const { courseId, deckId } = useParams()
  const back = useBack(`/c/${courseId}/decks?mode=cards`)
  const title = useLocation().state?.title
  const [cards, setCards] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getExcluded(courseId, deckId)
      .then(setCards)
      .catch(() => setError('Nie udało się pobrać wyrzuconych kart.'))
  }, [courseId, deckId])

  function restore(card) {
    setCards((list) => list.filter((c) => c.id !== card.id))
    restoreCard(courseId, deckId, card.id).catch(() => {
      setCards((list) => [card, ...list])
      setError(`Nie udało się przywrócić „${card.front}”. Spróbuj ponownie.`)
    })
  }

  const topbar = <PageBar title={title ? `Wyrzucone · ${title}` : 'Wyrzucone'} onBack={back} />

  return (
    <AppShell topbar={topbar}>
      <p className="hint">Te karty nie pojawiają się w powtórkach. Przywrócona karta wraca do kontenera 1.</p>
      {error && <p className="error-text">{error}</p>}
      {!cards && !error && <p className="empty">Ładowanie...</p>}
      {cards && cards.length === 0 && <p className="empty">Nie ma wyrzuconych kart.</p>}
      {cards && cards.length > 0 && (
        <ul className="excluded-list">
          {cards.map((card) => (
            <li key={card.id}>
              <span className="excluded-text"><strong>{card.front}</strong><small>{card.back}</small></span>
              <button className="btn small" onClick={() => restore(card)}>Przywróć</button>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  )
}
