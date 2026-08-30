import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { getSession, sendAnswer } from '../api/flashcardsApi'
import AppShell from '../components/layout/AppShell'
import QuizHeader from '../components/quiz/QuizHeader'
import Flashcard from '../components/flashcards/Flashcard'

export default function Flashcards() {
  const { courseId, deckId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const title = location.state?.title || 'Fiszki'
  const [cards, setCards] = useState(null)
  const [index, setIndex] = useState(0)
  const [known, setKnown] = useState(0)
  const [unknown, setUnknown] = useState(0)

  function loadSession() {
    setCards(null)
    setIndex(0)
    setKnown(0)
    setUnknown(0)
    getSession(courseId, deckId).then(setCards).catch(() => setCards([]))
  }

  useEffect(() => {
    loadSession()
  }, [courseId, deckId])

  function answer(userKnown) {
    const card = cards[index]
    sendAnswer(courseId, deckId, card.cardIndex, userKnown).catch(() => {})
    if (userKnown) setKnown((k) => k + 1)
    else setUnknown((u) => u + 1)
    setIndex((i) => i + 1)
  }

  useEffect(() => {
    function onKey(e) {
      if (!cards || index >= cards.length) return
      if (e.key === 'ArrowRight') answer(true)
      else if (e.key === 'ArrowLeft') answer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const topbar = <QuizHeader title={title} onBack={() => navigate('/')} />

  if (!cards) return <AppShell topbarContent={topbar}><p>Ładowanie talii...</p></AppShell>
  if (cards.length === 0) return <AppShell topbarContent={topbar}><p>Błąd ładowania talii.</p></AppShell>

  if (index >= cards.length) {
    return (
      <AppShell topbarContent={topbar}>
        <h2 className="question">Sesja ukończona!</h2>
        <p style={{ textAlign: 'center' }}>
          Znam: <strong>{known}</strong> · Nie znam: <strong>{unknown}</strong>
        </p>
        <p style={{ textAlign: 'center' }}>
          Słówka „nie znam" wróciły na listę 1 — pojawią się w kolejnych sesjach najczęściej.
        </p>
        <div className="swipe-hints">
          <button className="btn" onClick={() => navigate('/')}>← Kursy</button>
          <button className="btn active" onClick={loadSession}>Jeszcze raz</button>
        </div>
      </AppShell>
    )
  }

  const card = cards[index]

  return (
    <AppShell topbarContent={topbar}>
      <p style={{ textAlign: 'center' }}>Karta {index + 1} z {cards.length}</p>
      <Flashcard
        key={card.cardIndex}
        card={card}
        onAnswer={answer}
      />
    </AppShell>
  )
}
