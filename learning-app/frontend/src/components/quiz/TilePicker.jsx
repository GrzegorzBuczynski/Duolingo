import { useState } from 'react'
import { speakEffect } from '../../utils/speech'

/**
 * Ukladanie zdania z kafelkow. Kafelki po indeksie - to samo slowo moze wystapic w zdaniu dwa razy.
 * Odpowiedz: lista slow w kolejnosci wyboru. audioOf(slowo) - nagranie odtwarzane po wybraniu kafelka (albo brak).
 */
export default function TilePicker({ tiles, locked, onAnswerChange, audioOf }) {
  const [picked, setPicked] = useState([]) // indeksy kafelkow w kolejnosci wyboru

  function update(next) {
    setPicked(next)
    onAnswerChange(next.map((i) => tiles[i]))
  }

  function pick(i) {
    if (locked) return
    const url = audioOf?.(tiles[i])
    if (url) speakEffect({ url })
    update([...picked, i])
  }
  const unpick = (i) => !locked && update(picked.filter((p) => p !== i))

  return (
    <>
      <div className="blocks-container">
        {picked.map((i) => (
          <button key={i} className="block selected" onClick={() => unpick(i)}>{tiles[i]}</button>
        ))}
      </div>
      <div className="block-pool">
        {tiles.map((word, i) => (
          <button key={i} className={`block ${picked.includes(i) ? 'used' : ''}`} disabled={picked.includes(i) || locked}
            onClick={() => pick(i)}>{word}</button>
        ))}
      </div>
    </>
  )
}
