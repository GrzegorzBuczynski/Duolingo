/**
 * Zawartosc topbara w widoku lekcji - wspolna powloka po stronie AppShell.
 */
export default function QuizHeader({ title, onBack }) {
  return (
    <>
      <button className="btn" onClick={onBack}>← Powrót</button>
      <h2>{title}</h2>
      <span style={{ width: 90 }} />
    </>
  )
}
