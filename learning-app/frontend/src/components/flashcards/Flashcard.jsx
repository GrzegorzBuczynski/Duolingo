import { useRef, useState } from 'react'

const SWIPE_THRESHOLD = 90

export default function Flashcard({ card, onAnswer }) {
  const [side, setSide] = useState('pl')
  const startX = useRef(null)
  const swiped = useRef(false)
  const [delta, setDelta] = useState(0)

  function down(e) {
    startX.current = e.clientX
    swiped.current = false
  }

  function move(e) {
    if (startX.current === null) return
    setDelta(e.clientX - startX.current)
  }

  function up() {
    if (startX.current === null) return
    if (Math.abs(delta) > SWIPE_THRESHOLD) {
      swiped.current = true
      onAnswer(delta > 0)
    }
    startX.current = null
    setDelta(0)
  }

  function flip() {
    if (swiped.current) {
      swiped.current = false
      return
    }
    setSide(side === 'pl' ? 'en' : 'pl')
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
        onClick={flip}
      >
        <div className={`box-badge box-${card.box}`}>Lista {card.box} z 4</div>
        <div className="flashcard-word">{side === 'pl' ? card.pl : card.en}</div>
        <div className="fc-meta">{side === 'pl' ? 'polski' : 'angielski'} · kliknij, aby przełączyć</div>
      </div>
      <div className="swipe-hints">
        <button className="btn danger" onClick={() => onAnswer(false)}>← Nie znam</button>
        <button className="btn" onClick={() => onAnswer(true)}>Znam →</button>
      </div>
    </div>
  )
}
