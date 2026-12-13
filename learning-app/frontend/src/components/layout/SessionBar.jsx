import BackButton from './BackButton'

/**
 * Pierwsza linia widoku: tytul po lewej (+ drobny dopisek, np. licznik), przycisk "Wroc" przy prawej krawedzi.
 * Jeden wzorzec dla sesji (fiszki, lekcje, cwiczenia) i podstron (Ustawienia, Wyrzucone, listy talii).
 */
export function PageBar({ title, onBack, right }) {
  return (
    <>
      <h1 className="topbar-title left">
        {title}
        {right && <small className="topbar-sub">{right}</small>}
      </h1>
      {onBack && <BackButton onClick={onBack} />}
    </>
  )
}

/** Sesja nauki - ten sam pasek; onClose wraca do poprzedniego ekranu. */
export default function SessionBar({ title, onClose, right }) {
  return <PageBar title={title} onBack={onClose} right={right} />
}
