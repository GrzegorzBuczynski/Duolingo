// Odtwarzanie wypowiedzi: nagranie (tools/tts.js) albo - gdy go brak - synteza mowy przegladarki.
const VOICE_LANG = { en: 'en-US', es: 'es-ES', fr: 'fr-FR', pl: 'pl-PL' }

let current = null

export function stopSpeech() {
  if (current) {
    current.pause()
    current = null
  }
  window.speechSynthesis?.cancel()
}

/**
 * Odtwarza url; bez url (albo gdy plik nie zagra) - text glosem przegladarki w jezyku lang.
 * slow - wolniejsze tempo syntezy (nagrania wolne maja osobny url). Zwraca Promise konca odtwarzania.
 */
export function speak({ url, text, lang, slow = false }) {
  stopSpeech()
  const synth = () => new Promise((resolve) => {
    if (!window.speechSynthesis || !text) return resolve()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = VOICE_LANG[lang] ?? lang
    u.rate = slow ? 0.6 : 0.9
    u.onend = resolve
    u.onerror = resolve
    window.speechSynthesis.speak(u)
  })
  if (!url) return synth()
  return new Promise((resolve) => {
    const audio = new Audio(url)
    current = audio
    audio.onended = resolve
    audio.play().catch(() => synth().then(resolve))
  })
}
