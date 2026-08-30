const TABS = [
  { id: 'lessons', label: '📚' },
  { id: 'courses', label: '📖' },
  { id: 'difficulty', label: '🎯' },
  { id: 'settings', label: '⚙️' },
]

export default function TabBar({ active, onSelect }) {
  return (
    <div className="topbar">
      <div className="topbar-content">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            className={`tab-btn ${active === tab.id ? 'active' : ''}`}
            onClick={() => onSelect(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  )
}
