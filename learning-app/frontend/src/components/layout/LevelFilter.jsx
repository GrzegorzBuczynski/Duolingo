import { useState } from 'react'
import Sheet from './Sheet'

const MAX_IN_LABEL = 3 // wiecej poziomow nie miesci sie miedzy tytulem a "Wroc"

function label(levels, hidden) {
  const shown = levels.filter((l) => !hidden.includes(l.level)).map((l) => l.level)
  if (shown.length === levels.length) return 'Poziomy'
  if (!shown.length) return 'Brak'
  return shown.length <= MAX_IN_LABEL ? shown.join(' ') : `${shown.length} z ${levels.length}`
}

/**
 * Chip w pierwszej linii listy: ktore poziomy sa widoczne (wiele naraz). Arkusz: "Zaznacz / Odznacz wszystkie"
 * i przycisk na kazdy poziom. levels: [{ level, total, done }] albo [{ level, note }]; hidden - poziomy ukryte; onChange(hidden).
 */
export default function LevelFilter({ levels, hidden, onChange }) {
  const [open, setOpen] = useState(false)
  const all = levels.every((l) => !hidden.includes(l.level))

  function toggle(level) {
    onChange(hidden.includes(level) ? hidden.filter((h) => h !== level) : [...hidden, level])
  }

  return (
    <>
      <button className="course-chip level-chip filter" onClick={() => setOpen(true)} aria-haspopup="dialog"
        aria-label="Widoczne poziomy">
        <span>{label(levels, hidden)}</span>
        <span className="course-chip-caret" aria-hidden="true">▾</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Widoczne poziomy">
        <div className="course-rows">
          <button className="btn" onClick={() => onChange(all ? levels.map((l) => l.level) : [])}>
            {all ? 'Odznacz wszystkie' : 'Zaznacz wszystkie'}
          </button>
          {levels.map((l) => {
            const on = !hidden.includes(l.level)
            return (
              <button key={l.level} className={`course-row ${on ? 'active' : ''}`} aria-pressed={on}
                onClick={() => toggle(l.level)}>
                <span className="course-row-icon level-code">{l.level}</span>
                <span className="course-row-text"><small>{l.note ?? `ukończone ${l.done} z ${l.total}`}</small></span>
                {on && <span className="course-row-check">✓</span>}
              </button>
            )
          })}
          <button className="btn primary" onClick={() => setOpen(false)}>Gotowe</button>
        </div>
      </Sheet>
    </>
  )
}
