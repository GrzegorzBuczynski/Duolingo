/** message - wlasny tekst przy poprawnej odpowiedzi (np. pochwala po dopasowaniu wszystkich par). */
export default function Feedback({ visible, wasCorrect, correctText, message }) {
  if (!visible) return null
  return (
    <div className={`feedback ${wasCorrect ? 'correct' : 'incorrect'}`} role="status">
      {wasCorrect ? message ?? 'Brawo! Prawidłowa odpowiedź.' : `Źle. Poprawna to: ${correctText}`}
    </div>
  )
}
