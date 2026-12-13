import { useEffect, useState } from 'react'

const CERT_URL = '/mojelingo-ca.crt'

/**
 * Certyfikat serwera w sieci lokalnej (infra/caddy/Caddyfile.lan) - bez niego telefon nie ufa adresowi https
 * i nie pozwala zainstalowac aplikacji. Serwer bez takiego certyfikatu (domena, dev) - nic nie pokazuje.
 */
export default function LanCertificate() {
  const [available, setAvailable] = useState(false)

  useEffect(() => {
    // typ tresci, bo brakujacy plik serwer zastepuje strona aplikacji (200, text/html)
    fetch(CERT_URL, { method: 'HEAD' })
      .then((r) => setAvailable(r.ok && (r.headers.get('content-type') ?? '').includes('x509')))
      .catch(() => {})
  }, [])

  if (!available) return null
  return (
    <>
      <div className="row-actions">
        <a className="btn" href={CERT_URL} download="mojelingo-ca.crt">Pobierz certyfikat</a>
        {!window.isSecureContext && (
          <a className="btn primary" href={`https://${window.location.hostname}/profile`}>Otwórz HTTPS</a>
        )}
      </div>
      <p className="hint">
        Raz na każdym urządzeniu: 1. pobierz certyfikat, 2. w ustawieniach telefonu wyszukaj „certyfikat CA”, wybierz
        „Zainstaluj” i wskaż pobrany plik, 3. otwórz aplikację przez HTTPS i zainstaluj ją.
      </p>
    </>
  )
}
