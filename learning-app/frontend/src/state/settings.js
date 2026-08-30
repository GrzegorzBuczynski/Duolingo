const STORAGE_KEY = 'mojelingo_settings'
const DEFAULT_TYPES = ['multiple_choice', 'word_blocks', 'typing']

export function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (raw && Array.isArray(raw.types)) return raw
  } catch (e) {
    // uszkodzony JSON -> zwroc domyslne
  }
  return { types: [...DEFAULT_TYPES] }
}

export function saveSettings(settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}

export function loadQuizTypes() {
  return loadSettings().types
}
