import { useEffect } from 'react'
import { speak, stopSpeech } from '../../utils/speech'
import TilePicker from './TilePicker'

/**
 * Sluchanie: zdanie odtwarzane po wejsciu, uzytkownik sklada je z kafelkow (slowa zdania + kilka spoza niego).
 * question: { text, lang, audio, audioSlow, tiles: [slowo], tileAudio: { slowo: nagranie } }
 */
export default function SentenceTiles({ question, locked, onAnswerChange }) {
  const play = (slow) => speak({ url: slow ? question.audioSlow : question.audio, text: question.text, lang: question.lang, slow })

  useEffect(() => {
    play(false)
    return stopSpeech
  }, [question])

  return (
    <div className="listen">
      <div className="listen-controls">
        <button className="btn listen-btn" onClick={() => play(false)}>🔊 Odtwórz</button>
        <button className="btn listen-btn" onClick={() => play(true)}>🐢 Wolniej</button>
      </div>
      <TilePicker tiles={question.tiles} locked={locked} onAnswerChange={onAnswerChange}
        audioOf={(word) => question.tileAudio?.[word]} />
    </div>
  )
}
