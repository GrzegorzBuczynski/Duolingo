export default function Typing({ locked, onAnswerChange }) {
  return (
    <input
      type="text"
      className="text-input"
      placeholder="Wpisz odpowiedź..."
      disabled={locked}
      onChange={(e) => onAnswerChange(e.target.value)}
    />
  )
}
