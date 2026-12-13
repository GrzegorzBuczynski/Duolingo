import BottomNav from './BottomNav'

/**
 * Jedyna powloka widokow: kontener + topbar + przewijalny #view (+ dolna nawigacja).
 * variant:
 *   "tabs"    - topbar + dolna nawigacja (ekrany kursu, Postep, Profil)
 *   "session" - tylko pasek sesji (lekcja, fiszki) - cala wysokosc na tresc
 *   "bare"    - bez paskow (logowanie)
 */
export default function AppShell({ variant = 'tabs', topbar, children }) {
  return (
    <div className={`container shell-${variant}`}>
      {variant !== 'bare' && <header className="topbar">{topbar}</header>}
      <main id="view">{children}</main>
      {variant === 'tabs' && <BottomNav />}
    </div>
  )
}
