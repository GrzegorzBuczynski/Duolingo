import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getUserMe } from '../api/userApi'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'

export default function Profile() {
  const [me, setMe] = useState(null)

  useEffect(() => {
    getUserMe().then(setMe).catch(() => setMe({ username: '?' }))
  }, [])

  return (
    <AppShell topbar={<PageBar title="Profil" />}>
      <div className="stack">
        <div className="profile-card">
          <span className="avatar" aria-hidden="true">{me?.username?.[0]?.toUpperCase() ?? '·'}</span>
          <span className="profile-text">
            <strong>{me?.username ?? 'Ładowanie...'}</strong>
            <small>Konto lokalne · logowanie pojawi się w kolejnym etapie</small>
          </span>
        </div>
        <nav className="menu">
          <Link className="menu-item" to="/profile/settings">
            <span>Ustawienia</span>
            <small>typy zadań, fiszki, eksport danych</small>
            <span className="chev" aria-hidden="true">›</span>
          </Link>
        </nav>
      </div>
    </AppShell>
  )
}
