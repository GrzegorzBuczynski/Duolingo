import apiClient from '../api/client'

/**
 * Ustawienia i przypiete talie na koncie (GET/PUT /api/users/me/preferences). Ekrany czytaja je synchronicznie
 * z localStorage (state/settings.js, state/pins.js) - localStorage jest kopia konta: po zalogowaniu
 * syncPreferences() wpisuje do niego dane konta, a kazdy zapis ustawien/przypiec wysyla calosc na konto.
 * Dokument: { settings: {...}, pins: { [courseId]: [deckId, ...] }, path: { [courseId]: {...} } } (state/pathView.js).
 */
export const SETTINGS_KEY = 'mojelingo_settings'
export const PINS_KEY = 'mojelingo_pinned_decks_v3'
export const PATH_KEY = 'mojelingo_path'
const OLD_PINS_KEYS = ['mojelingo_pinned_decks_v2', 'mojelingo_pinned_decks']
const OWNER_KEY = 'mojelingo_prefs_user' // czyje dane sa w localStorage
const PUSH_DELAY_MS = 600

let syncedUser = null
let pushTimer = null

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch (e) {
    return null
  }
}

function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    // brak localStorage - ustawienia dzialaja do odswiezenia strony
  }
}

const localDocument = () => ({
  settings: read(SETTINGS_KEY) ?? undefined,
  pins: read(PINS_KEY) ?? undefined,
  path: read(PATH_KEY) ?? undefined,
})

/**
 * Po zalogowaniu (AuthGate): konto ma ustawienia -> zastepuja kopie w przegladarce; konto bez ustawien ->
 * wysylamy kopie z przegladarki, ale tylko jej wlasciciela (albo dane sprzed kont - wtedy przejmuje je
 * pierwsze konto); dane innego konta sa czyszczone. Blad sieci nie blokuje aplikacji.
 */
export async function syncPreferences(username) {
  if (syncedUser === username) return
  try {
    const res = await apiClient.get('/users/me/preferences')
    const owner = read(OWNER_KEY)
    if (res.status === 200 && res.data && typeof res.data === 'object') {
      write(SETTINGS_KEY, res.data.settings ?? null)
      write(PINS_KEY, res.data.pins ?? null)
      write(PATH_KEY, res.data.path ?? null)
      OLD_PINS_KEYS.forEach((k) => write(k, null))
    } else if (owner == null || owner === username) {
      await apiClient.put('/users/me/preferences', localDocument())
    } else {
      write(SETTINGS_KEY, null)
      write(PINS_KEY, null)
      write(PATH_KEY, null)
      OLD_PINS_KEYS.forEach((k) => write(k, null))
    }
    write(OWNER_KEY, username)
    syncedUser = username
  } catch (e) {
    // bez polaczenia zostaje kopia z przegladarki; nastepna proba przy kolejnym wejsciu
  }
}

/** Po kazdej zmianie ustawien lub przypiec - wysylka calosci na konto (zbiorczo, z opoznieniem). */
export function pushPreferences() {
  if (!syncedUser) return
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    apiClient.put('/users/me/preferences', localDocument()).catch(() => {})
  }, PUSH_DELAY_MS)
}
