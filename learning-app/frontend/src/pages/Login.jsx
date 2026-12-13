import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getAuthStatus, login, register } from '../api/authApi'
import AppShell from '../components/layout/AppShell'

const MIN_PASSWORD = 8

/** Komunikat bledu z backendu (ResponseStatusException -> message) albo ogolny. */
function errorText(error, fallback) {
  return error.response?.data?.message || fallback
}

/**
 * Logowanie i zakladanie konta. Po sukcesie pelne przeladowanie na "/" - nowa sesja, czyste dane w pamieci.
 * Przy pierwszej rejestracji mozna przejac postepy z konta "demo" (sprzed wprowadzenia logowania).
 */
export default function Login() {
  const [status, setStatus] = useState(null)
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [claimDemo, setClaimDemo] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getAuthStatus()
      .then((s) => {
        setStatus(s)
        if (s.demoClaimable) setMode('register')
      })
      .catch(() => setError('Brak połączenia z serwerem.'))
  }, [])

  if (status?.username) return <Navigate to="/" replace />
  // Formularz dopiero po statusie - tryb (logowanie / zakladanie konta) zalezy od niego
  if (!status) {
    return <AppShell variant="bare"><p className="empty">{error || 'Ładowanie...'}</p></AppShell>
  }

  const registering = mode === 'register'
  const canRegister = status.registrationOpen || status.demoClaimable

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (registering && password.length < MIN_PASSWORD) {
      setError(`Hasło musi mieć co najmniej ${MIN_PASSWORD} znaków.`)
      return
    }
    setBusy(true)
    try {
      if (registering) await register(username, password, Boolean(status.demoClaimable && claimDemo))
      else await login(username, password)
      window.location.assign('/')
    } catch (err) {
      setError(errorText(err, registering ? 'Nie udało się założyć konta.' : 'Nie udało się zalogować.'))
      setBusy(false)
    }
  }

  return (
    <AppShell variant="bare">
      <form className="auth" onSubmit={submit}>
        <div className="auth-logo" aria-hidden="true">🦉</div>
        <h1 className="auth-title">{registering ? 'Załóż konto' : 'Zaloguj się'}</h1>
        <label className="auth-field">
          <span>Nazwa użytkownika</span>
          <input className="text-input" autoComplete="username" value={username} required
            onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="auth-field">
          <span>Hasło</span>
          <input className="text-input" type="password" value={password} required
            autoComplete={registering ? 'new-password' : 'current-password'}
            onChange={(e) => setPassword(e.target.value)} />
          {registering && <small className="hint">Co najmniej {MIN_PASSWORD} znaków.</small>}
        </label>
        {registering && status.demoClaimable && (
          <label className="auth-check">
            <input type="checkbox" checked={claimDemo} onChange={(e) => setClaimDemo(e.target.checked)} />
            <span>Przejmij dotychczasowe postępy (konto bez hasła sprzed wprowadzenia logowania)</span>
          </label>
        )}
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="btn primary" type="submit" disabled={busy}>
          {registering ? 'Załóż konto' : 'Zaloguj'}
        </button>
        {canRegister && (
          <button type="button" className="auth-switch" onClick={() => { setMode(registering ? 'login' : 'register'); setError('') }}>
            {registering ? 'Mam już konto — zaloguj się' : 'Nie masz konta? Załóż je'}
          </button>
        )}
      </form>
    </AppShell>
  )
}
