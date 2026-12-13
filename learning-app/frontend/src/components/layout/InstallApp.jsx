import { useEffect, useState } from 'react'
import { canPrompt, isIOS, isStandalone, onInstallChange, promptInstall } from '../../state/install'
import LanCertificate from './LanCertificate'

/**
 * Ikona na pulpicie / ekranie glownym i okno bez paska adresu (PWA).
 * Android i Windows (Chrome, Edge): przycisk z systemowym oknem instalacji; iOS: instrukcja (Safari > Udostepnij).
 * Instalacja wymaga HTTPS albo localhost - inaczej przegladarka jej nie oferuje.
 */
export default function InstallApp() {
  const [, refresh] = useState(0)
  const [done, setDone] = useState(false)
  useEffect(() => onInstallChange(() => refresh((n) => n + 1)), [])

  if (isStandalone() || done) return <p className="hint">Aplikacja jest zainstalowana na tym urządzeniu.</p>
  if (canPrompt()) {
    return (
      <>
        <button className="btn primary" onClick={() => promptInstall().then(setDone)}>Zainstaluj aplikację</button>
        <p className="hint">Doda ikonę na pulpit / ekran główny.</p>
      </>
    )
  }
  if (isIOS()) {
    return (
      <>
        <p className="hint">
          W Safari dotknij <strong>Udostępnij</strong> (kwadrat ze strzałką), potem <strong>Do ekranu początkowego</strong>.
        </p>
        <LanCertificate />
      </>
    )
  }
  return (
    <>
      <p className="hint">
        {window.isSecureContext
          ? 'Przeglądarka nie proponuje teraz instalacji. W Chrome, Edge lub Brave użyj menu (⋮ albo ≡) → „Zainstaluj MojeLingo” / „Zainstaluj aplikację”, na telefonie „Dodaj do ekranu głównego”.'
          : 'Instalacja wymaga połączenia przez HTTPS (adres zaczynający się od https://) albo localhost.'}
      </p>
      <LanCertificate />
    </>
  )
}
