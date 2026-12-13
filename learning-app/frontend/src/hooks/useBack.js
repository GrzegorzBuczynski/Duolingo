import { useNavigate } from 'react-router-dom'

/**
 * Powrot do poprzedniego ekranu (jak przycisk "wstecz" przegladarki).
 * Gdy nie ma historii w aplikacji (wejscie z linku/odswiezenie) - przejscie do fallback.
 * Dolne zakladki nawiguja bezposrednio i z tego nie korzystaja.
 */
export function useBack(fallback) {
  const navigate = useNavigate()
  return () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate(fallback, { replace: true })
  }
}
