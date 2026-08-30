export default function QuizHeader({ title, progressPercent, onBack }) {
  return (
    <>
      <div className="topbar">
        <div className="topbar-content" id="topbarQuiz">
          <button className="btn" onClick={onBack}>← Powrót</button>
          <h2>{title}</h2>
          <span style={{ width: 90 }} />
        </div>
      </div>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>
    </>
  )
}
