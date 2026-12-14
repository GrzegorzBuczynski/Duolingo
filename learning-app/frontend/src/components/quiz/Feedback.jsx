/** message - wlasny tekst przy poprawnej odpowiedzi (np. pochwala po dopasowaniu wszystkich par);
 * translation - tlumaczenie uslyszanego tekstu (zadania ze sluchu). */
export default function Feedback({ visible, wasCorrect, correctText, message, translation }) {
  if (!visible) return null
  return (
    <div className={`feedback ${wasCorrect ? 'correct' : 'incorrect'}`} role="status">
      {wasCorrect ? message ?? 'Brawo! Prawidłowa odpowiedź.' : `Źle. Poprawna to: ${correctText}`}
      {translation && <span className="feedback-translation">{translation}</span>}
    </div>
  )
}
