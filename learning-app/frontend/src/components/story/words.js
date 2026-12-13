// Klucz slowa w slowniczku opowiesci - ta sama regula co w tools/tts.js (wordKey)
export function wordKey(token) {
  return token.replace(/[’`]/g, "'").toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
}

/** Tokeny zdania do wyswietlenia: raw - jak w tekscie (z interpunkcja), key - '' dla samej interpunkcji. */
export function tokens(text) {
  return text.split(/\s+/).filter(Boolean).map((raw) => ({ raw, key: wordKey(raw) }))
}

/** Slowa zdania bez interpunkcji na brzegach, z zachowana wielkoscia liter (kafelki Sluchania). */
export function bareWords(text) {
  return text.split(/\s+/)
    .map((raw) => raw.replace(/[’`]/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean)
}
