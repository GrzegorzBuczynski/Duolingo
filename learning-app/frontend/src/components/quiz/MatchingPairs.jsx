import { useEffect, useRef, useState } from 'react'
import FitText from './FitText'

const WRONG_MS = 650 // jak dlugo bledna para swieci na czerwono

function shuffle(items) {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * Dopasuj pary. Klik zaznacza slowo, ponowny klik odznacza, klik innego w tej samej kolumnie
 * przenosi zaznaczenie; mozna zaczac od dowolnej kolumny. Gdy wybrane sa obie strony:
 * poprawna para zostaje dopasowana, bledna na chwile swieci na czerwono i sie odznacza.
 */
export default function MatchingPairs({ question, locked, onAnswerChange, onPairResult }) {
  const [rights] = useState(() => shuffle(question.pairs.map(([, right]) => right)))
  const [left, setLeft] = useState(null)
  const [right, setRight] = useState(null)
  const [matched, setMatched] = useState([])
  const [wrong, setWrong] = useState(false)
  const timer = useRef(null)
  // Slowa uzyte w blednej probie - ich pary licza sie jako "nie znam" (osobno dla kolumn: ten sam tekst moze byc po obu stronach)
  const missed = useRef({ left: new Set(), right: new Set() })

  useEffect(() => () => clearTimeout(timer.current), [])

  const isMatched = (word, isLeft) => matched.some((m) => m[isLeft ? 0 : 1] === word)

  function resolve(l, r) {
    setLeft(l)
    setRight(r)
    const index = question.pairs.findIndex(([a, b]) => a === l && b === r)
    if (index >= 0) {
      onPairResult?.(index, missed.current.left.has(l) || missed.current.right.has(r))
      const next = [...matched, [l, r]]
      setMatched(next)
      setLeft(null)
      setRight(null)
      if (next.length === question.pairs.length) onAnswerChange(next)
      return
    }
    missed.current.left.add(l)
    missed.current.right.add(r)
    setWrong(true)
    timer.current = setTimeout(() => {
      setWrong(false)
      setLeft(null)
      setRight(null)
    }, WRONG_MS)
  }

  function pick(word, isLeft) {
    if (locked || wrong || isMatched(word, isLeft)) return
    const own = isLeft ? left : right
    const other = isLeft ? right : left
    const setOwn = isLeft ? setLeft : setRight
    if (own === word) setOwn(null)
    else if (other !== null) resolve(isLeft ? word : other, isLeft ? other : word)
    else setOwn(word)
  }

  function stateOf(word, isLeft) {
    if (isMatched(word, isLeft)) return 'matched'
    const chosen = isLeft ? left : right
    if (chosen !== word) return ''
    return wrong ? 'wrong' : 'selected'
  }

  const column = (words, isLeft) => (
    <div className="matching-col">
      {words.map((word) => (
        <button
          key={word}
          className={`matching-btn ${stateOf(word, isLeft)}`}
          disabled={locked || isMatched(word, isLeft)}
          aria-pressed={(isLeft ? left : right) === word}
          onClick={() => pick(word, isLeft)}
        >
          <FitText text={word} />
        </button>
      ))}
    </div>
  )

  return (
    <div className="matching">
      {column(question.pairs.map(([l]) => l), true)}
      {column(rights, false)}
    </div>
  )
}
