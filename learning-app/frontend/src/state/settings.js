import { SETTINGS_KEY as STORAGE_KEY, pushPreferences } from './preferences'
const SETTINGS_VERSION = 5
const NEW_IN_V2 = ['matching', 'listening']

/** Typy zadan sciezki - jedyne miejsce z lista typow i ich etykietami. */
export const QUESTION_TYPES = [
  { type: 'multiple_choice', label: 'Wielokrotny wybór' },
  { type: 'word_blocks', label: 'Bloki tekstu' },
  { type: 'typing', label: 'Wpisywanie' },
  { type: 'matching', label: 'Dopasuj pary' },
  { type: 'listening', label: 'Słuchanie (audio)' },
]
/**
 * Dzwieki: all - wszystkie; listening - tylko zadania ze sluchu; none - zadne, sciezka nie podaje zadan ze sluchu.
 * Przyciski odtwarzania (glosnik, ▶) dzialaja zawsze - to swiadomy wybor uzytkownika.
 */
export const SOUND_MODES = [
  { value: 'all', label: 'Włączone' },
  { value: 'listening', label: 'Tylko w zadaniach ze słuchu' },
  { value: 'none', label: 'Wyłączone', hint: 'lekcje ścieżki pomijają zadania ze słuchu' },
]
const ALL_TYPES = QUESTION_TYPES.map((q) => q.type)

/** Maksimum kontenera 1 - do tylu kart jest dopelniany nowymi na starcie przebiegu (limit serwera: 100). */
export const CAPACITY_MIN = 1
export const CAPACITY_MAX = 100

export function clampCapacity(value) {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.min(CAPACITY_MAX, Math.max(CAPACITY_MIN, n)) : DEFAULTS.firstBoxCapacity
}

const DEFAULTS = {
  version: SETTINGS_VERSION,
  types: [...ALL_TYPES],
  keepFlippedSide: false,
  firstBoxCapacity: 20,
  autoplayAudio: true,
  sounds: 'all',
}

export function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (raw && Array.isArray(raw.types)) {
      if (raw.version === SETTINGS_VERSION) return { ...DEFAULTS, ...raw }
      // v4 -> v5: dzienny limit nowych zastapila pojemnosc K1 (pole bez odpowiednika - domyslne)
      // v1 nie znala nowych typow - wlaczamy je; v2/v3 zachowuja wybor uzytkownika
      const types = (raw.version ?? 1) < 2 ? [...new Set([...raw.types, ...NEW_IN_V2])] : raw.types
      const next = {
        ...DEFAULTS,
        types: types.filter((t) => ALL_TYPES.includes(t)),
        keepFlippedSide: raw.keepFlippedSide === true,
      }
      saveSettings(next)
      return next
    }
  } catch (e) {
    // uszkodzony JSON -> zwroc domyslne
  }
  return { ...DEFAULTS, types: [...ALL_TYPES] }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch (e) {
    // brak localStorage - zapis i tak trafia na konto
  }
  pushPreferences()
}

export function updateSettings(patch) {
  const next = { ...loadSettings(), ...patch }
  saveSettings(next)
  return next
}

/** Dzwieki po kliknieciu i automatyczne (poza zadaniami ze sluchu). */
export const effectsOn = () => loadSettings().sounds === 'all'

/** Czy pytanie lekcji jest wlaczone w ustawieniach; zdanie ze sluchu (word_blocks z audio) to bloki i sluchanie naraz. */
export function questionEnabled(question) {
  const { types, sounds } = loadSettings()
  const listening = question.type === 'listening' || (question.type === 'word_blocks' && Boolean(question.audio))
  return types.includes(question.type) && (!listening || (types.includes('listening') && sounds !== 'none'))
}

export function loadCapacity() {
  return clampCapacity(loadSettings().firstBoxCapacity)
}
