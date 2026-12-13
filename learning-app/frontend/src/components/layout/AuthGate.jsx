import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { getAuthStatus } from '../../api/authApi'
import { syncPreferences } from '../../state/preferences'
import AppShell from './AppShell'

/**
 * Trasy aplikacji tylko po zalogowaniu: raz na wejscie sprawdza sesje, bez niej - ekran logowania.
 * Przed pokazaniem ekranow pobiera ustawienia konta do przegladarki (ekrany czytaja je synchronicznie).
 */
export default function AuthGate() {
  const [status, setStatus] = useState(undefined) // undefined - sprawdzam, null - blad sieci

  useEffect(() => {
    getAuthStatus()
      .then(async (s) => {
        if (s.username) await syncPreferences(s.username)
        setStatus(s)
      })
      .catch(() => setStatus(null))
  }, [])

  if (status === undefined) return <AppShell variant="bare"><p className="empty">Ładowanie...</p></AppShell>
  if (status === null) {
    return <AppShell variant="bare"><p className="empty">Brak połączenia z serwerem. Odśwież stronę.</p></AppShell>
  }
  if (!status.username) return <Navigate to="/login" replace />
  return <Outlet />
}
