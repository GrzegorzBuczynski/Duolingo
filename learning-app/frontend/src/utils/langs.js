/** Nazwy jezykow w interfejsie (polskim). */
export const LANG_NAMES = {
  pl: 'polski',
  en: 'angielski',
  es: 'hiszpański',
  fr: 'francuski',
}

export function langName(code) {
  return LANG_NAMES[code] ?? code
}
