const STORAGE_KEY = 'mojelingo_settings'
const SETTINGS_VERSION = 2
const ALL_TYPES = ['multiple_choice', 'word_blocks', 'typing', 'matching', 'listening']
const NEW_IN_V2 = ['matching', 'listening']

export function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (raw && Array.isArray(raw.types)) {
      if (raw.version === SETTINGS_VERSION) return raw
      const merged = [...new Set([...raw.types, ...NEW_IN_V2])]
        .filter((t) => ALL_TYPES.includes(t))
      const next = { version: SETTINGS_VERSION, types: merged }
      saveSettings(next)
      return next
    }
  } catch (e) {
    // uszkodzony JSON -> zwroc domyslne
  }
  return { version: SETTINGS_VERSION, types: [...ALL_TYPES] }
}

export function saveSettings(settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}

export function loadQuizTypes() {
  return loadSettings().types
}
