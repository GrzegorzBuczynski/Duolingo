import { useEffect, useState } from 'react'
import { speak, stopSpeech } from '../../utils/speech'

/**
 * Sluchanie: zdanie odtwarzane po wejsciu, uzytkownik sklada je z kafelkow (slowa zdania + kilka spoza niego).
 * Kafelki po indeksie - to samo slowo moze wystapic w zdaniu dwa razy. Odpowiedz: lista slow w kolejnosci.
 * question: { text, lang, audio, audioSlow, tiles: [slowo] }
 */
export default function SentenceTiles({ question, locked, onAnswerChange }) {
  const [picked, setPicked] = useState([]) // indeksy kafelkow w kolejnosci wyboru

  const play = (slow) => speak({ url: slow ? question.audioSlow : question.audio, text: question.text, lang: question.lang, slow })

  useEffect(() => {
    play(false)
    return stopSpeech
  }, [question])

  function update(next) {
    setPicked(next)
    onAnswerChange(next.map((i) => question.tiles[i]))
  }

  const pick = (i) => !locked && update([...picked, i])
  const unpick = (i) => !locked && update(picked.filter((p) => p !== i))

  return (
    <div className="listen">
      <div className="listen-controls">
        <button className="btn listen-btn" onClick={() => play(false)}>🔊 Odtwórz</button>
        <button className="btn listen-btn" onClick={() => play(true)}>🐢 Wolniej</button>
      </div>
      <div className="blocks-container">
        {picked.map((i) => (
          <button key={i} className="block selected" onClick={() => unpick(i)}>{question.tiles[i]}</button>
        ))}
      </div>
      <div className="block-pool">
        {question.tiles.map((word, i) => (
          <button key={i} className={`block ${picked.includes(i) ? 'used' : ''}`} disabled={picked.includes(i) || locked}
            onClick={() => pick(i)}>{word}</button>
        ))}
      </div>
    </div>
  )
}
