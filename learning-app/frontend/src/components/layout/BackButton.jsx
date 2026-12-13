import { BackIcon } from './icons'

/** Przycisk powrotu w tresci strony: strzalka + "Wroc". */
export default function BackButton({ onClick, label = 'Wróć' }) {
  return (
    <button className="back-btn" onClick={onClick}>
      <BackIcon />
      <span>{label}</span>
    </button>
  )
}
