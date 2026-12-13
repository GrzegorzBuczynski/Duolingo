import { useCallback, useEffect, useRef, useState } from 'react'
import { sendReport } from '../../api/feedbackApi'
import Sheet from '../layout/Sheet'
import { BugIcon } from '../layout/icons'
import { KINDS, reportContext } from './place'

const MAX_TEXT = 100
const THANKS_MS = 1500

/**
 * Robak: zgloszenie bledu w biezacym miejscu (rodzaj + opcjonalny opis do 100 znakow).
 * where - argument reportContext; onOpenChange(otwarty) - ekran wylacza wtedy swoje skroty klawiszowe.
 */
export default function ReportButton({ where, onOpenChange }) {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState(null)
  const [text, setText] = useState('')
  const [status, setStatus] = useState('') // '' | sending | sent
  const [error, setError] = useState('')
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const change = useCallback((value) => {
    clearTimeout(timer.current)
    setOpen(value)
    onOpenChange?.(value)
  }, [onOpenChange])
  const close = useCallback(() => change(false), [change])

  function start(e) {
    e.currentTarget.blur() // Enter po zamknieciu ma zatwierdzac zadanie, nie otwierac zgloszenia
    setKind(null)
    setText('')
    setStatus('')
    setError('')
    change(true)
  }

  async function send(e) {
    e.preventDefault()
    setStatus('sending')
    setError('')
    try {
      await sendReport(kind, text.trim(), reportContext(where))
      setStatus('sent')
      timer.current = setTimeout(close, THANKS_MS)
    } catch (err) {
      setStatus('')
      setError(err.response?.data?.message || 'Nie udało się wysłać zgłoszenia. Sprawdź połączenie.')
    }
  }

  const ready = kind && (kind !== 'other' || text.trim()) && status !== 'sending'
  return (
    <>
      <button className="report-btn" aria-label="Zgłoś błąd" title="Zgłoś błąd" onClick={start}><BugIcon /></button>
      <Sheet open={open} onClose={close} title="Zgłoś błąd">
        {status === 'sent' ? (
          <p className="sheet-text" role="status">Zgłoszenie wysłane. Dziękujemy!</p>
        ) : (
          <form onSubmit={send}>
            <div className="report-kinds" role="radiogroup" aria-label="Rodzaj błędu">
              {Object.entries(KINDS).map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={kind === id}
                  className={`btn ${kind === id ? 'chosen' : ''}`} onClick={() => setKind(id)}>{label}</button>
              ))}
            </div>
            <label className="report-text">
              <span>{kind === 'other' ? 'Co jest nie tak?' : 'Opis (opcjonalnie)'}<small>{text.length}/{MAX_TEXT}</small></span>
              <input className="text-input" maxLength={MAX_TEXT} value={text} autoComplete="off"
                onChange={(e) => setText(e.target.value)} />
            </label>
            <p className="hint report-hint">Kurs, zadanie i nagranie dołączą się same.</p>
            {error && <p className="error-text" role="alert">{error}</p>}
            <div className="sheet-actions">
              <button type="button" className="btn" onClick={close}>Anuluj</button>
              <button type="submit" className="btn primary" disabled={!ready}>Wyślij</button>
            </div>
          </form>
        )}
      </Sheet>
    </>
  )
}
