import { useState } from 'react'
import { plural } from '../../utils/plural'
import Sheet from './Sheet'

/**
 * Chip poziomu (np. "A1") po prawej w topbarze Sciezki; arkusz z lista poziomow jak lista kursow.
 * levels: [{ level, name, total, done }]
 */
export default function LevelSwitcher({ levels, current, onSelect }) {
  const [open, setOpen] = useState(false)

  function select(level) {
    setOpen(false)
    if (level !== current) onSelect(level)
  }

  return (
    <>
      <button className="course-chip level-chip" onClick={() => setOpen(true)} aria-haspopup="dialog"
        aria-label={`Poziom ${current}`}>
        <span>{current}</span>
        <span className="course-chip-caret" aria-hidden="true">▾</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Poziom">
        <div className="course-rows">
          {levels.map((l) => (
            <button key={l.level} className={`course-row ${l.level === current ? 'active' : ''}`}
              onClick={() => select(l.level)}>
              <span className="course-row-icon level-code">{l.level}</span>
              <span className="course-row-text">
                <strong>{l.name}</strong>
                <small>ukończone {l.done} z {plural(l.total, 'lekcja', 'lekcje', 'lekcji')}</small>
              </span>
              {l.level === current && <span className="course-row-check">✓</span>}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  )
}
