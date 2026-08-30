import { useState } from 'react'

function shuffle(items) {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function isPairCorrect(pairs, pl, en) {
  return pairs.some(([plWord, enWord]) => plWord === pl && enWord === en)
}

export default function MatchingPairs({ question, locked, onAnswerChange }) {
  const [rights] = useState(() => shuffle(question.pairs.map(([, en]) => en)))
  const [leftSel, setLeftSel] = useState(null)
  const [rightSel, setRightSel] = useState(null)
  const [matched, setMatched] = useState([])

  function tryMatch(pl, en) {
    if (!isPairCorrect(question.pairs, pl, en)) return false
    const next = [...matched, [pl, en]]
    setMatched(next)
    setLeftSel(null)
    setRightSel(null)
    if (next.length === question.pairs.length) onAnswerChange(next)
    return true
  }

  function pick(pl, en) {
    if (locked) return
    if (pl) {
      setLeftSel(pl)
      return
    }
    if (leftSel && tryMatch(leftSel, en)) return
    setRightSel(leftSel ? null : en)
  }

  const stateOf = (word, isLeft) => {
    if (matched.some((m) => (isLeft ? m[0] : m[1]) === word)) return 'matched'
    if (isLeft && leftSel === word) return 'selected'
    if (!isLeft && rightSel === word) return 'selected'
    return ''
  }

  return (
    <div className="matching">
      <div className="matching-col">
        {question.pairs.map(([pl]) => (
          <button
            key={pl}
            className={`matching-btn ${stateOf(pl, true)}`}
            disabled={locked}
            onClick={() => pick(pl, null)}
          >
            {pl}
          </button>
        ))}
      </div>
      <div className="matching-col">
        {rights.map((en) => (
          <button
            key={en}
            className={`matching-btn ${stateOf(en, false)}`}
            disabled={locked}
            onClick={() => pick(null, en)}
          >
            {en}
          </button>
        ))}
      </div>
    </div>
  )
}
