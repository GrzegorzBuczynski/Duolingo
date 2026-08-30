import { useState } from 'react'

export default function WordBlocks({ question, locked, onAnswerChange }) {
  const [selected, setSelected] = useState([])

  function toggle(word) {
    if (locked) return
    const next = selected.includes(word)
      ? selected.filter((w) => w !== word)
      : [...selected, word]
    setSelected(next)
    onAnswerChange(next)
  }

  return (
    <>
      <div className="blocks-container">
        {selected.map((word) => (
          <div key={word} className="block selected" onClick={() => toggle(word)}>
            {word}
          </div>
        ))}
      </div>
      <div className="block-pool">
        {question.blocks.map((word) => (
          <div
            key={word}
            className={`block ${selected.includes(word) ? 'selected' : ''}`}
            onClick={() => toggle(word)}
          >
            {word}
          </div>
        ))}
      </div>
    </>
  )
}
