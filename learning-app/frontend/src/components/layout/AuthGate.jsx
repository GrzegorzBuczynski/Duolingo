import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { getAuthStatus } from '../../api/authApi'
import AppShell from './AppShell'

/** Trasy aplikacji tylko po zalogowaniu: raz na wejscie sprawdza sesje, bez niej - ekran logowania. */
export default function AuthGate() {
  const [status, setStatus] = useState(undefined) // undefined - sprawdzam, null - blad sieci

  useEffect(() => {
    getAuthStatus().then(setStatus).catch(() => setStatus(null))
  }, [])

  if (status === undefined) return <AppShell variant="bare"><p className="empty">Ładowanie...</p></AppShell>
  if (status === null) {
    return <AppShell variant="bare"><p className="empty">Brak połączenia z serwerem. Odśwież stronę.</p></AppShell>
  }
  if (!status.username) return <Navigate to="/login" replace />
  return <Outlet />
}
