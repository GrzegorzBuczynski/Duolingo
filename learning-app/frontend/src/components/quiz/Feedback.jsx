export default function Feedback({ visible, wasCorrect, correctText }) {
  if (!visible) return null
  return (
    <div className={`feedback ${wasCorrect ? 'correct' : 'incorrect'}`}>
      {wasCorrect ? 'Brawo! Prawidłowa odpowiedź.' : `Źle. Poprawna to: ${correctText}`}
    </div>
  )
}
