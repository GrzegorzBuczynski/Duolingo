import { useEffect } from 'react'

function speak(text) {
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  utterance.rate = 0.85
  window.speechSynthesis.speak(utterance)
}

export default function ListeningTyping({ question, locked, onAnswerChange }) {
  useEffect(() => {
    if (!locked) speak(question.word)
  }, [question, locked])

  return (
    <div>
      <button className="btn listen-btn" disabled={locked} onClick={() => speak(question.word)}>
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
