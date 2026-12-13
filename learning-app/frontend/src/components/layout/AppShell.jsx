import BottomNav from './BottomNav'

/**
 * Jedyna powloka widokow: kontener + topbar + przewijalny #view (+ dolna nawigacja).
 * variant:
 *   "tabs"    - topbar + dolna nawigacja (ekrany kursu, Postep, Profil)
 *   "session" - tylko pasek sesji (lekcja, fiszki) - cala wysokosc na tresc
 *   "bare"    - bez paskow (logowanie)
 * footer - przyciski zawsze widoczne przy dolnej krawedzi (przewija sie tylko tresc nad nimi)
 */
export default function AppShell({ variant = 'tabs', topbar, footer, children }) {
  return (
    <div className={`container shell-${variant}`}>
      {variant !== 'bare' && <header className="topbar">{topbar}</header>}
      <main id="view">{children}</main>
      {footer && <footer className="view-footer">{footer}</footer>}
      {variant === 'tabs' && <BottomNav />}
    </div>
  )
}
