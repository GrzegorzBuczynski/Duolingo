import { useRef, useState } from 'react'

const SWIPE_THRESHOLD = 90

export default function Flashcard({ card, revealed, onReveal, onAnswer }) {
  const startX = useRef(null)
  const [delta, setDelta] = useState(0)

  function down(e) {
    if (!revealed) return
    startX.current = e.clientX
  }

  function move(e) {
    if (startX.current === null) return
    setDelta(e.clientX - startX.current)
  }

  function up() {
    if (startX.current === null) return
    if (delta > SWIPE_THRESHOLD) onAnswer(true)
    else if (delta < -SWIPE_THRESHOLD) onAnswer(false)
    startX.current = null
    setDelta(0)
  }

  const dragStyle = delta !== 0 ? { transform: `translateX(${delta}px)`, opacity: 0.9 } : undefined

  return (
    <div>
      <div
        className="flashcard"
        style={dragStyle}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={up}
      >
        <div className="flashcard-word" onClick={!revealed ? onReveal : undefined}>
          {revealed ? card.en : card.pl}
        </div>
        <div className="fc-meta">Lista {card.box} {revealed ? '· przeciągnij lub użyj przycisków' : ''}</div>
      </div>
      {revealed ? (
        <div className="swipe-hints">
          <button className="btn danger" onClick={() => onAnswer(false)}>← Nie znam</button>
          <button className="btn" onClick={() => onAnswer(true)}>Znam →</button>
        </div>
      ) : (
        <button className="btn" style={{ width: '100%' }} onClick={onReveal}>
          Pokaż odpowiedź
        </button>
      )}
    </div>
  )
}
