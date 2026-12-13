/** Jak czesto kontener wraca: K1 w kazdym przebiegu, K2 co drugi, K3 co czwarty, K4 co osmy. */
const FREQUENCY = ['każdy przebieg', 'co 2. przebieg', 'co 4. przebieg', 'co 8. przebieg']

/**
 * Cztery kwadratowe kontenery z liczba kart. Z onSelect - przyciski (start nauki od poczatku kontenera),
 * bez - sam podglad. active = wybrany kontener albo kontener
 * biezacej karty (zlota ramka), inRound = kontenery biezacego przebiegu (jasna obwodka).
 */
export default function BoxButtons({ boxes, active, inRound = [], onSelect, compact = false }) {
  return (
    <div className={`box-buttons ${onSelect ? '' : 'static'} ${compact ? 'compact' : ''}`}>
      {[1, 2, 3, 4].map((box) => {
        const count = boxes?.[box] ?? 0
        const className = `box-btn level-${box} ${active === box ? 'active' : ''} ${inRound.includes(box) ? 'in-round' : ''}`
        const content = (
          <>
            <span className="box-name">Kontener {box}</span>
            <strong className="box-count">{boxes ? count : '…'}</strong>
            <small>{FREQUENCY[box - 1]}</small>
          </>
        )
        if (!onSelect) return <span key={box} className={className}>{content}</span>
        return (
          <button
            key={box}
            className={className}
            disabled={count === 0}
            onClick={() => onSelect(box)}
            aria-label={`Kontener ${box}: ${count} kart, powtarzany ${FREQUENCY[box - 1]}. Ucz się od początku.`}
          >
            {content}
          </button>
        )
      })}
    </div>
  )
}
