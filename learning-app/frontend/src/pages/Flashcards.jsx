import { useEffect } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'
import QuizHeader from '../components/quiz/QuizHeader'
import Flashcard from '../components/flashcards/Flashcard'
import { useDeckSession } from '../hooks/useDeckSession'

const BOX_ICONS = ['📥', '📦', '📦', '📦', '⭐']

export default function Flashcards() {
  const { courseId, deckId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const title = location.state?.title || 'Fiszki'
  const session = useDeckSession(courseId, deckId)
  const { boxes, activeBox, cards, index, known, unknown } = session

  useEffect(() => {
    function onKey(e) {
      if (!cards || index >= cards.length) return
      if (e.key === 'ArrowRight') session.answer(true)
      else if (e.key === 'ArrowLeft') session.answer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const topbar = <QuizHeader title={title} onBack={() => navigate('/')} />
  const finished = cards && index >= cards.length

  return (
    <AppShell topbarContent={topbar}>
      <div className="box-tabs">
        {[1, 2, 3, 4, 5].map((box) => (
          <button
            key={box}
            className={`box-tab ${activeBox === box ? 'active' : ''}`}
            onClick={() => session.loadBox(box)}
          >
            {BOX_ICONS[box - 1]} {box}
            <br />
            {boxes ? (boxes.boxes[box] ?? 0) : '…'}
          </button>
        ))}
      </div>
      {!cards && <p>Ładowanie sesji...</p>}
      {cards && cards.length === 0 && (
        <p style={{ textAlign: 'center' }}>Lista {activeBox} jest pusta. Wybierz inną.</p>
      )}
      {cards && finished && (
        <>
          <h2 className="question">Lista {activeBox} ukończona!</h2>
          <p style={{ textAlign: 'center' }}>
            Znam: <strong>{known}</strong> · Nie znam: <strong>{unknown}</strong>
          </p>
          {activeBox < 5 && <p style={{ textAlign: 'center' }}>Przechodzę do kolejnej listy z kartami...</p>}
          <div className="swipe-hints">
            <button className="btn" onClick={() => navigate('/')}>← Kursy</button>
            <button className="btn active" onClick={() => session.loadBox(activeBox)}>Powtórz</button>
          </div>
        </>
      )}
      {cards && !finished && cards.length > 0 && (
        <>
          <p style={{ textAlign: 'center' }}>Karta {index + 1} z {cards.length} · lista {activeBox}</p>
          <Flashcard key={cards[index].cardIndex} card={cards[index]} onAnswer={session.answer} />
          <button
            className="fc-skip"
            onClick={() => {
              if (window.confirm('Przenieść tę fiszkę od razu do listy 5 (umiem)? Nie będzie już powtarzana.')) {
                session.masterCurrent()
              }
            }}
          >
            ⭐ Wiem to — przenieś na listę 5 (bez powtórek)
          </button>
        </>
      )}
    </AppShell>
  )
}
