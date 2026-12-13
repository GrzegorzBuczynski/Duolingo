export default function ActivityTile({ icon, title, note, badge, onClick }) {
  return (
    <button className="tile" onClick={onClick}>
      <span className="tile-icon" aria-hidden="true">{icon}</span>
      <strong>{title}</strong>
      <small>{note}</small>
      {badge && <span className="tile-badge">{badge}</span>}
    </button>
  )
}
