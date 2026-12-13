import { effectsOn } from '../state/settings'

// Odtwarzanie wypowiedzi: nagranie (tools/tts.js) albo - gdy go brak - synteza mowy przegladarki.
// Zawsze gra tylko jedno: kazde wywolanie przerywa poprzednie (takze jego zapasowa synteze).
const VOICE_LANG = { en: 'en-US', es: 'es-ES', fr: 'fr-FR', pl: 'pl-PL' }

let current = null
let seq = 0 // numer biezacego odtwarzania - spoznione zdarzenia starszych sa ignorowane

export function stopSpeech() {
  seq++
  if (current) {
    current.pause()
    current = null
  }
  window.speechSynthesis?.cancel()
}

/**
 * Odtwarza url; bez url (albo gdy pliku nie da sie odtworzyc) - text glosem przegladarki w jezyku lang.
 * slow - wolniejsze tempo syntezy (nagrania wolne maja osobny url). Zwraca Promise konca odtwarzania.
 */
export function speak({ url, text, lang, slow = false }) {
  stopSpeech()
  const id = seq
  const synth = () => new Promise((resolve) => {
    if (!window.speechSynthesis || !text || id !== seq) return resolve()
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
    audio.play().catch((err) => {
      // Przerwane przez nowsze odtwarzanie (AbortError / inny numer) - bez zapasowej syntezy, zeby glosy sie nie nakladaly
      if (err?.name === 'AbortError' || id !== seq) return resolve()
      synth().then(resolve)
    })
  })
}

/** Dzwiek dodatkowy (po kliknieciu slowa, automatyczny) - tylko przy wlaczonych dzwiekach w Ustawieniach. */
export function speakEffect(options) {
  return effectsOn() ? speak(options) : Promise.resolve()
}
