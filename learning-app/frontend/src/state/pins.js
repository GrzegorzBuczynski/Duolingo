// v3: kolektory kursu sa domyslnie przypiete (dopisywane raz do przypiec z v2).
// v2: pierwsza talia kursu byla domyslnie przypieta. v1 (najstarszy klucz): pierwsza talia byla na wierzchu
// zawsze, a lista zawierala tylko dodatkowe przypiecia.
import { PINS_KEY as STORAGE_KEY, pushPreferences } from './preferences'

const V2_KEY = 'mojelingo_pinned_decks_v2'
const LEGACY_KEY = 'mojelingo_pinned_decks'

// { [courseId]: [deckId, ...] } - kopia z konta (state/preferences.js)
function loadAll(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {}
  } catch (e) {
    return {}
  }
}

/**
 * Przypiete talie kursu - wspolne dla Fiszek i Par. Gdy uzytkownik jeszcze niczego nie zmienial w tym kursie
 * - defaults (kolektory, a bez kolektorow pierwsza talia). Pusta zapisana lista = swiadomie odpiete wszystko.
 * Przypiecia ze starszych wersji sa przenoszone z dopisanymi domyslnymi.
 */
export function loadPins(courseId, defaults = []) {
  const current = loadAll(STORAGE_KEY)[courseId]
  if (Array.isArray(current)) return current
  const older = loadAll(V2_KEY)[courseId] ?? loadAll(LEGACY_KEY)[courseId]
  if (Array.isArray(older)) return [...new Set([...defaults, ...older])]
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
  pushPreferences()
}
