import { useEffect, useState } from 'react'
import { useBack } from '../hooks/useBack'
import { getMyFeedback, saveNote, withdrawReport } from '../api/feedbackApi'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'
import { KINDS } from '../components/report/place'

const MAX_NOTE = 400
const errorText = (e, fallback) => e.response?.data?.message || fallback

/** Uwagi uzytkownika o aplikacji i kursach (jedna notatka do edycji) oraz jego zgloszenia bledow z zadan. */
export default function FeedbackPage() {
  const back = useBack('/profile')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(null) // zapisana tresc; null = jeszcze nie wczytano
  const [reports, setReports] = useState([])
  const [message, setMessage] = useState('')
  const [thanks, setThanks] = useState('')

  useEffect(() => {
    getMyFeedback()
      .then((f) => {
        setNote(f.note)
        setSaved(f.note)
        setReports(f.reports)
      })
      .catch((e) => setMessage(errorText(e, 'Nie udało się pobrać uwag.')))
  }, [])

  async function submit(e) {
    e.preventDefault()
    setMessage('')
    try {
      const text = note.trim()
      await saveNote(text)
      setNote(text)
      setSaved(text)
      setThanks(text ? 'Uwagi wysłane. Dziękujemy!' : 'Uwagi usunięte.')
    } catch (err) {
      setMessage(errorText(err, 'Nie udało się wysłać uwag.'))
    }
  }

  async function withdraw(id) {
    setMessage('')
    try {
      await withdrawReport(id)
      setReports((list) => list.filter((r) => r.id !== id))
    } catch (err) {
      setMessage(errorText(err, 'Nie udało się usunąć zgłoszenia.'))
    }
  }

  return (
    <AppShell topbar={<PageBar title="Podziel się uwagami" onBack={back} />}>
      <div className="stack">
        {message && <p className="error-text" role="alert">{message}</p>}
        <form className="feedback-form" onSubmit={submit}>
          <label htmlFor="feedback-note">
            <span>Co poprawić, czego brakuje, co się podoba?</span>
            <small>{note.length}/{MAX_NOTE}</small>
          </label>
          <textarea id="feedback-note" rows={7} maxLength={MAX_NOTE} value={note} disabled={saved === null}
            onChange={(e) => { setNote(e.target.value); setThanks('') }} />
          {thanks && <p className="hint" role="status">{thanks}</p>}
          <button className="btn primary" type="submit" disabled={saved === null || note.trim() === saved}>
            {saved ? 'Zapisz zmiany' : 'Wyślij'}
          </button>
        </form>
        <section className="settings-group">
          <h2>Twoje zgłoszenia błędów</h2>
          {reports.length === 0 && <p className="hint">Błąd w zadaniu zgłosisz ikoną robaka na ekranie nauki.</p>}
          {reports.map((r) => (
            <div key={r.id} className="setting report-row">
              <span>
                {KINDS[r.kind]}{r.text && `: ${r.text}`}
                <small>{[r.context.place, r.context.question].filter(Boolean).join(' · ')}</small>
              </span>
              <button className="btn small" onClick={() => withdraw(r.id)}>Usuń</button>
            </div>
          ))}
        </section>
      </div>
    </AppShell>
  )
}
