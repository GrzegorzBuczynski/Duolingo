import { useState } from 'react'

export default function MultipleChoice({ question, locked, onSelect }) {
  const [selected, setSelected] = useState(null)

  function pick(option) {
    if (locked) return
    setSelected(option)
    onSelect(option)
  }

  return (
    <div className="options">
      {question.options.map((option) => (
        <button
          key={option}
          className="answer-btn"
          style={option === selected ? { borderColor: '#b0b0b0' } : undefined}
          onClick={() => pick(option)}
        >
          {option}
        </button>
      ))}
    </div>
  )
}
