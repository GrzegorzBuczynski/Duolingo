import { forwardRef, useImperativeHandle, useRef, useState } from 'react'

const THRESHOLD = 100 // px przesuniecia, po ktorym karta odlatuje
const FLICK_SPEED = 0.6 // px/ms - szybki rzut odlatuje nawet przy krotkim ruchu
const TAP_SLOP = 6 // px - mniejszy ruch to klikniecie (odwrocenie karty)
const FLY_MS = 220

const clamp01 = (v) => Math.max(0, Math.min(1, v))

/** Etykieta kontenera: 0 = karta nowa. */
export function boxLabel(box) {
  return box ? `Kontener ${box}` : 'Nowa'
}

/**
 * Karta przesuwana jak profil w Tinderze: podaza za palcem, obraca sie, pokazuje stempel,
 * po przekroczeniu progu odlatuje w bok. Klik bez ruchu odwraca karte.
 * ref.fly(known) - ten sam odlot z przyciskow i klawiatury.
 * labels = { front, back } - nazwy jezykow stron; onPlay(url) - odtworzenie nagrania widocznej strony.
 */
const SwipeCard = forwardRef(function SwipeCard({ card, side, labels, onFlip, onAnswer, onPlay }, ref) {
  const el = useRef(null)
  const drag = useRef(null)
  const leaving = useRef(false)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [motion, setMotion] = useState(null)

  function fly(known) {
    if (leaving.current) return
    leaving.current = true
    const width = el.current?.parentElement?.clientWidth || window.innerWidth
    setMotion('fly')
    setPos((p) => ({ x: (known ? 1 : -1) * (width + 200), y: p.y + 40 }))
    setTimeout(() => onAnswer(known), FLY_MS)
  }

  useImperativeHandle(ref, () => ({ fly }))

  function down(e) {
    if (leaving.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    el.current.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }
    setMotion(null)
  }

  function move(e) {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.abs(dx) > TAP_SLOP || Math.abs(dy) > TAP_SLOP) d.moved = true
    if (d.moved) setPos({ x: dx, y: dy * 0.35 })
  }

  function up(e) {
    const d = drag.current
    if (!d) return
    drag.current = null
    if (!d.moved) {
      onFlip()
      return
    }
    const dx = e.clientX - d.x
    const speed = Math.abs(dx) / Math.max(1, performance.now() - d.t)
    if (Math.abs(dx) > THRESHOLD || (speed > FLICK_SPEED && Math.abs(dx) > 40)) {
      fly(dx > 0)
      return
    }
    setMotion('back')
    setPos({ x: 0, y: 0 })
  }

  function cancel() {
    drag.current = null
    setMotion('back')
    setPos({ x: 0, y: 0 })
  }

  const audio = side === 'front' ? card.audioFront : card.audioBack
  const rotate = Math.max(-22, Math.min(22, pos.x * 0.07))
  const style = {
    transform: `translate(${pos.x}px, ${pos.y}px) rotate(${rotate}deg)`,
    transition: motion === 'fly' ? `transform ${FLY_MS}ms ease-in` : motion === 'back' ? 'transform 180ms ease-out' : 'none',
  }

  return (
    <div
      ref={el}
      className="fc-card top"
      style={style}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      role="button"
      aria-label={`${side === 'front' ? card.front : card.back}. Kliknij, aby odwrócić.`}
    >
      <span className="fc-stamp yes" style={{ opacity: clamp01(pos.x / THRESHOLD) }}>ZNAM</span>
      <span className="fc-stamp no" style={{ opacity: clamp01(-pos.x / THRESHOLD) }}>NIE ZNAM</span>
      <span className={`fc-badge ${card.box ? '' : 'new'}`}>{boxLabel(card.box)}</span>
      <span key={side} className="fc-face">
        <span className="fc-side">{labels?.[side] ?? (side === 'front' ? 'przód' : 'tył')}</span>
        <span className="fc-word">{side === 'front' ? card.front : card.back}</span>
        {audio && (
          <button
            className="fc-play"
            aria-label="Odtwórz nagranie"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onClick={() => onPlay?.(audio)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </button>
        )}
      </span>
      <span className="fc-hint">dotknij, aby odwrócić · przesuń w bok</span>
    </div>
  )
})

export default SwipeCard
