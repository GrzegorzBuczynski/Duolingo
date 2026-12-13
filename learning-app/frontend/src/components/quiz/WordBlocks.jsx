import { useEffect, useMemo } from 'react'
import { shuffle } from '../../utils/shuffle'
import { speak, stopSpeech } from '../../utils/speech'
import TilePicker from './TilePicker'

const MAX_TRIES = 10

/** Kafelki wymieszane tak, zeby slowa zdania nie staly od razu we wlasciwej kolejnosci. */
function mixed(question) {
  const order = question.correct_order.join(' ')
  const inOrder = (tiles) => tiles.filter((w) => question.correct_order.includes(w)).join(' ') === order
  let tiles = shuffle(question.blocks)
  for (let i = 0; i < MAX_TRIES && question.correct_order.length > 1 && inOrder(tiles); i++) tiles = shuffle(question.blocks)
  return tiles
}

/** Zdanie z kafelkow; pytanie z nagraniem (audio) = ukladanie ze sluchu, nagranie gra po wejsciu. */
export default function WordBlocks({ question, locked, onAnswerChange }) {
  const tiles = useMemo(() => mixed(question), [question])
  const play = () => speak({ url: question.audio, text: question.word, lang: question.lang })

  const audioOf = (word) => question.blockAudio?.[question.blocks.indexOf(word)]

  useEffect(() => {
    if (question.audio) play()
    return stopSpeech
  }, [question])

  return (
    <div className="listen">
      {question.audio && (
        <div className="listen-controls">
          <button className="btn listen-btn" onClick={play}>🔊 Odtwórz</button>
        </div>
      )}
      <TilePicker tiles={tiles} locked={locked} onAnswerChange={onAnswerChange} audioOf={audioOf} />
    </div>
  )
}
