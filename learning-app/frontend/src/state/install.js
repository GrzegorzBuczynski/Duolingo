// Instalacja jako aplikacja (PWA): Chrome/Edge (Android, Windows) daja zdarzenie beforeinstallprompt - zapamietujemy je
// przy starcie, a przycisk w Ustawieniach pokazuje systemowe okno instalacji. iOS: tylko recznie (Udostepnij).
let deferred = null
const listeners = new Set()
const notify = () => listeners.forEach((fn) => fn())

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferred = e
  notify()
})
window.addEventListener('appinstalled', () => {
  deferred = null
  notify()
})

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
}

/** Uruchomiona jako zainstalowana aplikacja (okno bez paska adresu). */
export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}

export function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export const canPrompt = () => deferred !== null

/** Systemowe okno instalacji; true - uzytkownik zainstalowal. */
export async function promptInstall() {
  if (!deferred) return false
  const event = deferred
  deferred = null
  event.prompt()
  const { outcome } = await event.userChoice
  notify()
  return outcome === 'accepted'
}

export function onInstallChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
