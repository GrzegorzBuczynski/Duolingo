import { useEffect, useRef, useState } from 'react'
import { excludeCard, getDeckStats, sendAnswer, startSession } from '../api/flashcardsApi'
import { loadCapacity } from '../state/settings'

const EMPTY_TALLY = { known: 0, unknown: 0, excluded: 0 }

/**
 * Nauka fiszek: biezacy przebieg (box = null) albo wybrany kontener od poczatku (box = 1..4).
 * Serwer wybiera karty i przenosi je miedzy kontenerami; tu jest kolejka (kazda karta raz)
 * i liczniki kontenerow odswiezane po kazdej odpowiedzi.
 */
export function useDeckSession(courseId, deckId, box) {
  const [queue, setQueue] = useState(null)
  const [round, setRound] = useState(null)
  const [size, setSize] = useState(0)
  const [stats, setStats] = useState(null)
  const [tally, setTally] = useState(EMPTY_TALLY)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  // Rosnie przy kazdej odpowiedzi - klucz karty, zeby nowa karta startowala z pozycji wyjsciowej
  const turn = useRef(0)

  function refreshStats() {
    getDeckStats(courseId, deckId, loadCapacity()).then(setStats).catch(() => {})
  }

  useEffect(() => {
    let alive = true
    setQueue(null)
    setError('')
    setTally(EMPTY_TALLY)
    startSession(courseId, deckId, loadCapacity(), box ?? undefined)
      .then((s) => {
        if (!alive) return
        setQueue(s.cards)
        setSize(s.cards.length)
        setRound({ number: s.round, boxes: s.boxes })
        refreshStats()
      })
      .catch(() => alive && setError('Nie udało się pobrać fiszek. Sprawdź połączenie i spróbuj ponownie.'))
    return () => {
      alive = false
    }
  }, [courseId, deckId, box, reload])

  function answer(known) {
    const [card, ...rest] = queue
    turn.current += 1
    sendAnswer(courseId, deckId, card.cardId, known)
      .then(refreshStats)
      .catch(() => setError('Ostatnia odpowiedź nie została zapisana. Sprawdź połączenie.'))
    setQueue(rest)
    setTally((t) => (known ? { ...t, known: t.known + 1 } : { ...t, unknown: t.unknown + 1 }))
  }

  function exclude() {
    const [card, ...rest] = queue
    turn.current += 1
    excludeCard(courseId, deckId, card.cardId)
      .then(refreshStats)
      .catch(() => setError(`Nie udało się wyrzucić „${card.front}”. Sprawdź połączenie.`))
    setQueue(rest)
    setTally((t) => ({ ...t, excluded: t.excluded + 1 }))
  }

  // Ponowne pobranie: w trybie przebiegu serwer zaczyna nastepny, w trybie kontenera - ten sam od poczatku
  function restart() {
    setReload((r) => r + 1)
  }

  const remaining = queue?.length ?? 0
  return {
    loading: queue === null && !error,
    current: queue?.[0] ?? null,
    next: queue?.[1] ?? null,
    remaining,
    percent: size ? Math.round(((size - remaining) / size) * 100) : 0,
    finished: queue !== null && remaining === 0,
    round,
    stats,
    tally,
    error,
    turn: turn.current,
    answer,
    exclude,
    restart,
  }
}
