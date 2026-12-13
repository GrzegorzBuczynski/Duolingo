import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getUserMe } from '../api/userApi'
import { logout } from '../api/authApi'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'
import InstallApp from '../components/layout/InstallApp'

export default function Profile() {
  const [me, setMe] = useState(null)

  useEffect(() => {
    getUserMe().then(setMe).catch(() => setMe({ username: '?' }))
  }, [])

  // Pelne przeladowanie: czysci dane poprzedniego konta trzymane w pamieci aplikacji
  function signOut() {
    logout().catch(() => {}).finally(() => window.location.assign('/login'))
  }

  return (
    <AppShell topbar={<PageBar title="Profil" />}>
      <div className="stack">
        <div className="profile-card">
          <span className="avatar" aria-hidden="true">{me?.username?.[0]?.toUpperCase() ?? '·'}</span>
          <span className="profile-text">
            <strong>{me?.username ?? 'Ładowanie...'}</strong>
            <small>Zalogowano</small>
          </span>
        </div>
        <nav className="menu">
          <Link className="menu-item" to="/profile/settings">
            <span>Ustawienia</span>
            <small>typy zadań, fiszki, eksport danych</small>
            <span className="chev" aria-hidden="true">›</span>
          </Link>
          <Link className="menu-item" to="/profile/password">
            <span>Zmiana hasła</span>
            <small>nowe hasło do konta</small>
            <span className="chev" aria-hidden="true">›</span>
          </Link>
          <Link className="menu-item" to="/profile/feedback">
            <span>Podziel się uwagami</span>
            <small>pomysły, uwagi i Twoje zgłoszenia błędów</small>
            <span className="chev" aria-hidden="true">›</span>
          </Link>
          <Link className="menu-item" to="/profile/sources">
            <span>Źródła i licencje</span>
            <small>skąd są poziomy słów i głosy nagrań</small>
            <span className="chev" aria-hidden="true">›</span>
          </Link>
          {me?.role === 'OWNER' && (
            <Link className="menu-item" to="/profile/reports">
              <span>Zgłoszenia</span>
              <small>uwagi i błędy od użytkowników</small>
              <span className="chev" aria-hidden="true">›</span>
            </Link>
          )}
          {me?.role === 'OWNER' && (
            <Link className="menu-item" to="/profile/invites">
              <span>Kody zaproszeń</span>
              <small>rejestracja tylko z kodem, nowe kody</small>
              <span className="chev" aria-hidden="true">›</span>
            </Link>
          )}
        </nav>
        <section className="settings-group">
          <h2>Aplikacja na pulpicie</h2>
          <div className="install-box">
            <InstallApp />
          </div>
        </section>
        <button className="btn" onClick={signOut}>Wyloguj</button>
      </div>
    </AppShell>
  )
}
