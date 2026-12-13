import { NavLink, useLocation, useParams } from 'react-router-dom'
import { lastCourseId } from '../../state/courses'

const ICONS = {
  learn: <path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" />,
  path: <path d="M8.5 18H15a3 3 0 000-6H9a3 3 0 010-6h6.5M6 20.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5zM18 8.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z" />,
  stats: <path d="M5 20V11M12 20V5M19 20v-7" />,
  profile: <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4.5-6 8-6s7 2 8 6" />,
}

/** Zakladki glowne - jedyne miejsce z ich lista. */
const TABS = [
  { id: 'learn', label: 'Nauka', to: (c) => (c ? `/c/${c}` : '/'), match: (p) => p.startsWith('/c/') && !p.endsWith('/path') },
  { id: 'path', label: 'Ścieżka', to: (c) => (c ? `/c/${c}/path` : '/'), match: (p) => p.endsWith('/path') },
  { id: 'stats', label: 'Postęp', to: () => '/stats', match: (p) => p.startsWith('/stats') },
  { id: 'profile', label: 'Profil', to: () => '/profile', match: (p) => p.startsWith('/profile') },
]

export default function BottomNav() {
  const { courseId } = useParams()
  const { pathname } = useLocation()
  const course = courseId || lastCourseId()

  return (
    <nav className="bottom-nav" aria-label="Nawigacja główna">
      {TABS.map((tab) => (
        <NavLink
          key={tab.id}
          to={tab.to(course)}
          className={`nav-item ${tab.match(pathname) ? 'active' : ''}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[tab.id]}</svg>
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
