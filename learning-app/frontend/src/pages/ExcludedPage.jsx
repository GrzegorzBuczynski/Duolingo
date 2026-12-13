import { useEffect, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useBack } from '../hooks/useBack'
import { TRACKS, getExcluded, restoreCard } from '../api/flashcardsApi'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'

/**
 * Kontener "Wyrzucone": karty wyjete z nauki; przywrocenie = kontener 1, powtorka dzis.
 * ?track=type - wyrzucone z Wpisywania (wlasne kontenery), domyslnie z Fiszek i Par.
 */
export default function ExcludedPage() {
  const { courseId, deckId } = useParams()
  const [params] = useSearchParams()
  const track = params.get('track') === TRACKS.type ? TRACKS.type : TRACKS.cards
  const back = useBack(`/c/${courseId}/decks?mode=${track === TRACKS.type ? 'type' : 'cards'}`)
  const title = useLocation().state?.title
  const [cards, setCards] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getExcluded(courseId, deckId, track)
      .then(setCards)
      .catch(() => setError('Nie udało się pobrać wyrzuconych kart.'))
  }, [courseId, deckId, track])

  function restore(card) {
    setCards((list) => list.filter((c) => c.id !== card.id))
    restoreCard(courseId, deckId, card.id, track).catch(() => {
      setCards((list) => [card, ...list])
      setError(`Nie udało się przywrócić „${card.front}”. Spróbuj ponownie.`)
    })
  }

  const label = track === TRACKS.type ? 'Wyrzucone z wpisywania' : 'Wyrzucone'
  const topbar = <PageBar title={title ? `${label} · ${title}` : label} onBack={back} />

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
