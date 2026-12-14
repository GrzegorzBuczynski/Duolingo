import { useEffect, useState } from 'react'
import { useBack } from '../hooks/useBack'
import { deleteFeedback, getAllFeedback, markFeedbackDone, rejectFeedback } from '../api/feedbackApi'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'
import { KINDS } from '../components/report/place'

const FIELDS = {
  path: 'adres', course: 'kurs', number: 'zadanie nr', answer: 'odpowiedź', task: 'treść zadania',
  app: 'wersja', screen: 'ekran', browser: 'przeglądarka',
}

const label = (f) => (f.kind === 'note' ? 'Uwagi' : KINDS[f.kind] ?? f.kind)
const when = (iso) => new Date(iso).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' })
const errorText = (e, fallback) => e.response?.data?.message || fallback

/** Zgloszenie jako zwykly tekst - do wklejenia np. na liste zadan. */
function asText(f) {
  const { place, question, ...rest } = f.context
  return [
    `[${label(f)}] ${f.username}, ${when(f.createdAt)}${f.text ? `: ${f.text}` : ''}`,
    place && `  ${place}${question ? ` · ${question}` : ''}`,
    ...Object.entries(rest).map(([key, value]) => `  ${FIELDS[key] ?? key}: ${value}`),
  ].filter(Boolean).join('\n')
}

function Entry({ item, onDone, onReject, onDelete }) {
  const { place, question, ...rest } = item.context
  return (
    <article className="feedback-item">
      <p>
        <strong>{label(item)}</strong> · {item.username} <small>{when(item.createdAt)}</small>
        {item.trust === 'low' && <small className="feedback-low"> często odrzucane</small>}
        {item.outcome === 'rejected' && <small> · odrzucone</small>}
      </p>
      {item.text && <p className="feedback-text">{item.text}</p>}
      {(place || question) && <p className="hint">{[place, question].filter(Boolean).join(' · ')}</p>}
      {Object.keys(rest).length > 0 && (
        <details>
          <summary>Szczegóły</summary>
          <dl>
            {Object.entries(rest).map(([key, value]) => (
              <div key={key}><dt>{FIELDS[key] ?? key}</dt><dd>{String(value)}</dd></div>
            ))}
          </dl>
        </details>
      )}
      <div className="feedback-actions">
        {onDone && <button className="btn small" onClick={() => onDone(item.id)}>Załatwione</button>}
        {onReject && item.kind !== 'note' && <button className="btn small" onClick={() => onReject(item.id)}>Odrzuć</button>}
        <button className="btn small danger" onClick={() => onDelete(item.id)}>Usuń</button>
      </div>
    </article>
  )
}

/** Uwagi i zgloszenia bledow wszystkich uzytkownikow (tylko wlasciciel). */
export default function ReportsPage() {
  const back = useBack('/profile')
  const [items, setItems] = useState(null)
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState(false)

  const reload = () => getAllFeedback().then(setItems)

  useEffect(() => {
    reload().catch((e) => setMessage(errorText(e, 'Nie udało się pobrać zgłoszeń.')))
  }, [])

  async function run(action, id) {
    setMessage('')
    try {
      await action(id)
      await reload()
    } catch (e) {
      setMessage(errorText(e, 'Nie udało się zapisać zmiany.'))
    }
  }

  const open = items?.filter((f) => !f.doneAt) ?? []
  const done = items?.filter((f) => f.doneAt) ?? []

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(open.map(asText).join('\n\n'))
      setCopied(true)
    } catch (e) {
      setMessage('Nie udało się skopiować.')
    }
  }

  return (
    <AppShell topbar={<PageBar title="Zgłoszenia" right={items ? `${open.length} do sprawdzenia` : null} onBack={back} />}>
      <div className="stack">
        {message && <p className="error-text" role="alert">{message}</p>}
        {!items && !message && <p className="empty">Ładowanie...</p>}
        {items && open.length === 0 && <p className="empty">Nie ma nowych zgłoszeń.</p>}
        {open.length > 0 && (
          <button className="btn small" onClick={copyAll}>{copied ? 'Skopiowano' : 'Kopiuj wszystkie jako tekst'}</button>
        )}
        {open.map((f) => (
          <Entry key={f.id} item={f} onDone={(id) => run(markFeedbackDone, id)}
            onReject={(id) => run(rejectFeedback, id)} onDelete={(id) => run(deleteFeedback, id)} />
        ))}
        {done.length > 0 && (
          <details className="feedback-done">
            <summary>Załatwione ({done.length})</summary>
            {done.map((f) => <Entry key={f.id} item={f} onDelete={(id) => run(deleteFeedback, id)} />)}
          </details>
        )}
      </div>
    </AppShell>
  )
}
