import { useState } from 'react'
import { changePassword } from '../api/authApi'
import { useBack } from '../hooks/useBack'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'

const MIN_PASSWORD = 8
const EMPTY = { current: '', next: '', repeat: '' }

/** Profil > Zmiana hasla: obecne haslo + nowe dwa razy. */
export default function PasswordPage() {
  const back = useBack('/profile')
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setDone(false)
    setError('')
    if (form.next.length < MIN_PASSWORD) return setError(`Nowe hasło musi mieć co najmniej ${MIN_PASSWORD} znaków.`)
    if (form.next !== form.repeat) return setError('Nowe hasła nie są takie same.')
    setBusy(true)
    try {
      await changePassword(form.current, form.next)
      setForm(EMPTY)
      setDone(true)
    } catch (err) {
      setError(err.response?.data?.message || 'Nie udało się zmienić hasła.')
    } finally {
      setBusy(false)
    }
  }

  const field = (name, label, autoComplete, hint) => (
    <label className="auth-field">
      <span>{label}</span>
      <input className="text-input" type="password" value={form[name]} required autoComplete={autoComplete}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
      {hint && <small className="hint">{hint}</small>}
    </label>
  )

  return (
    <AppShell topbar={<PageBar title="Zmiana hasła" onBack={back} />}>
      <form className="stack" onSubmit={submit}>
        {field('current', 'Obecne hasło', 'current-password')}
        {field('next', 'Nowe hasło', 'new-password', `Co najmniej ${MIN_PASSWORD} znaków.`)}
        {field('repeat', 'Powtórz nowe hasło', 'new-password')}
        {error && <p className="error-text" role="alert">{error}</p>}
        {done && <p role="status">Hasło zmienione. Na innych urządzeniach trzeba zalogować się ponownie.</p>}
        <button className="btn primary" type="submit" disabled={busy}>Zmień hasło</button>
      </form>
    </AppShell>
  )
}
