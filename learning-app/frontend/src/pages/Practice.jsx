import { useEffect, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useBack } from '../hooks/useBack'
import { getPractice, sendAnswer, startSession } from '../api/flashcardsApi'
import { loadCapacity } from '../state/settings'
import AppShell from '../components/layout/AppShell'
import SessionBar from '../components/layout/SessionBar'
import QuizView from '../components/quiz/QuizView'

const PAIRS_PER_ROUND = 5

/**
 * load - skad karty: Pary biora je z kontenerow (ten sam przebieg / kontener co fiszki) i przesuwaja je
 * miedzy kontenerami; Wpisywanie to luzne cwiczenie na losowych kartach (bez wplywu na kontenery).
 */
const MODES = {
  pairs: {
    title: 'Pary',
    load: (courseId, deckId, box) => startSession(courseId, deckId, loadCapacity(), box ?? undefined)
      .then((s) => s.cards.slice(0, PAIRS_PER_ROUND * 3)),
    build: pairsQuestions,
    tracksBoxes: true,
  },
  type: {
    title: 'Wpisywanie',
    load: (courseId, deckId) => getPractice(courseId, deckId, 10),
    build: typingQuestions,
    tracksBoxes: false,
  },
}

// Karty w grupach po 5; w grupie bez powtorzen slow (przyciski par sa kluczowane tekstem).
// cardIds[i] - karta pary i (do przesuwania w kontenerach).
function pairsQuestions(cards) {
  const groups = []
  let group = []
  for (const card of cards) {
    if (group.some((c) => c.front === card.front || c.back === card.back)) continue
    group.push(card)
    if (group.length === PAIRS_PER_ROUND) {
      groups.push(group)
      group = []
    }
  }
  if (group.length >= 2) groups.push(group)
  return groups.map((g) => ({
    type: 'matching',
    question: 'Dopasuj pary',
    pairs: g.map((c) => [c.front, c.back]),
    cardIds: g.map((c) => c.cardId),
  }))
}

// "a / b" w tlumaczeniu = kilka poprawnych odpowiedzi
function typingQuestions(cards) {
  return cards.map((card) => ({
    type: 'typing',
    prompt: 'Przetłumacz',
    question: card.front,
    correct: card.back.split('/').map((s) => s.trim()).filter(Boolean),
  }))
}

export default function Practice({ mode }) {
  const { courseId, deckId } = useParams()
  const [params] = useSearchParams()
  const box = [1, 2, 3, 4].includes(Number(params.get('box'))) ? Number(params.get('box')) : null
  const title = useLocation().state?.title
  const config = MODES[mode]
  const [questions, setQuestions] = useState(null)
  const [error, setError] = useState('')
  const [round, setRound] = useState(0)
  const exit = useBack(`/c/${courseId}/decks?mode=${mode}`)

  useEffect(() => {
    setQuestions(null)
    setError('')
    config.load(courseId, deckId, box)
      .then((cards) => setQuestions(config.build(cards)))
      .catch(() => setError('Nie udało się pobrać kart do ćwiczenia.'))
  }, [courseId, deckId, box, config, round])

  // Para bez pomylki = "znam" (kontener wyzej), z pomylka = "nie znam" (kontener 1) - jak w fiszkach
  function pairResult(question, index, missed) {
    sendAnswer(courseId, deckId, question.cardIds[index], !missed)
      .catch(() => setError('Ostatni wynik pary nie został zapisany. Sprawdź połączenie.'))
  }

  const label = box ? `${config.title} · kontener ${box}` : config.title
  const topbar = <SessionBar title={title ? `${label} · ${title}` : label} onClose={exit} />

  return (
    <AppShell variant="session" topbar={topbar}>
      {error && <p className="error-text">{error}</p>}
      {!questions && !error && <p className="empty">Losuję karty...</p>}
      {questions && questions.length === 0 && (
        <p className="empty">{box ? `Kontener ${box} jest pusty albo ma za mało kart na pary.` : 'Za mało kart w tej talii do tego ćwiczenia.'}</p>
      )}
      {questions && questions.length > 0 && (
        <QuizView
          key={round}
          questions={questions}
          onExit={exit}
          exitLabel="← Wróć"
          restartLabel="Nowa runda"
          onRestart={() => setRound((r) => r + 1)}
          onPairResult={config.tracksBoxes ? pairResult : undefined}
        />
      )}
    </AppShell>
  )
}
