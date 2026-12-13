import { useEffect } from 'react'
import { speak as play, stopSpeech } from '../../utils/speech'

// Nagranie slowa (lekcje generowane z kart) albo synteza przegladarki w jezyku pytania (lekcje z plikow: angielski)
const speak = (question) => play({ url: question.audio, text: question.word, lang: question.lang ?? 'en' })

export default function ListeningTyping({ question, locked, onAnswerChange }) {
  useEffect(() => {
    if (!locked) speak(question)
  }, [question, locked])

  useEffect(() => stopSpeech, [])

  return (
    <div>
      <button className="btn listen-btn" disabled={locked} onClick={() => speak(question)}>
        🔊 Odtwórz
      </button>
      <input
        className="text-input"
        disabled={locked}
        placeholder="Wpisz, co usłyszałeś..."
        onChange={(e) => onAnswerChange(e.target.value)}
      />
    </div>
  )
}
