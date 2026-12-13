// v2: pierwsza talia kursu jest zwykla przypieta talia (domyslnie przypieta).
// v1 (stary klucz): pierwsza talia byla na wierzchu zawsze, a lista zawierala tylko dodatkowe przypiecia.
const STORAGE_KEY = 'mojelingo_pinned_decks_v2'
const LEGACY_KEY = 'mojelingo_pinned_decks'

// { [courseId]: [deckId, ...] } - w przegladarce do czasu ustawien na koncie (etap logowania)
function loadAll(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {}
  } catch (e) {
    return {}
  }
}

/**
 * Przypiete talie kursu. Gdy uzytkownik jeszcze niczego nie zmienial w tym kursie - defaults
 * (pierwsza talia). Pusta zapisana lista = swiadomie odpiete wszystko.
 * Przypiecia z v1 sa przenoszone z dopisana talia podstawowa (wtedy zawsze widoczna).
 */
export function loadPins(courseId, defaults = []) {
  const current = loadAll(STORAGE_KEY)[courseId]
  if (Array.isArray(current)) return current
  const legacy = loadAll(LEGACY_KEY)[courseId]
  if (Array.isArray(legacy)) return [...new Set([...defaults, ...legacy])]
  return defaults
}

export function savePins(courseId, deckIds) {
  const all = loadAll(STORAGE_KEY)
  all[courseId] = deckIds
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch (e) {
    // brak localStorage - przypiecie dziala do odswiezenia strony
  }
}
