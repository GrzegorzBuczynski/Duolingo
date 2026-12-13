import { useEffect, useState } from 'react'
import { speakEffect, stopSpeech } from '../../utils/speech'

/** question.optionAudio (opcjonalnie) - nagrania odpowiedzi jak options; klik odpowiedzi je odtwarza. */
export default function MultipleChoice({ question, locked, onSelect }) {
  const [selected, setSelected] = useState(null)
  useEffect(() => stopSpeech, [])

  function pick(option, index) {
    if (locked) return
    const url = question.optionAudio?.[index]
    if (url) speakEffect({ url })
    setSelected(option)
    onSelect(option)
  }

  return (
    <div className="options">
      {question.options.map((option, index) => (
        <button
          key={option}
          className={`answer-btn ${option === selected ? 'selected' : ''}`}
          onClick={() => pick(option, index)}
        >
          {option}
        </button>
      ))}
    </div>
  )
}
