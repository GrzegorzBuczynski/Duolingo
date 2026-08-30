import { useEffect, useState } from 'react'
import { getStats, getSession, masterCard, sendAnswer } from '../api/flashcardsApi'

/**
 * Sesja fiszek dla jednej talii: wybor listy (1-5), liczniki,
 * auto-przejscie na wyzsza liste po ukonczeniu.
 */
export function useDeckSession(courseId, deckId) {
  const [boxes, setBoxes] = useState(null)
  const [activeBox, setActiveBox] = useState(1)
  const [cards, setCards] = useState(null)
  const [index, setIndex] = useState(0)
  const [known, setKnown] = useState(0)
  const [unknown, setUnknown] = useState(0)

  function refreshStats() {
    getStats(courseId, deckId).then(setBoxes).catch(() => {})
  }

  function loadBox(box) {
    setActiveBox(box)
    setCards(null)
    setIndex(0)
    setKnown(0)
    setUnknown(0)
    getSession(courseId, deckId, box).then(setCards).catch(() => setCards([]))
  }

  function answer(userKnown) {
    const card = cards[index]
    const wasLast = index + 1 >= cards.length
    sendAnswer(courseId, deckId, card.cardIndex, userKnown).catch(() => {})
    if (userKnown) setKnown((k) => k + 1)
    else setUnknown((u) => u + 1)
    setIndex((i) => i + 1)
    if (wasLast) {
      getStats(courseId, deckId).then((s) => {
        setBoxes(s)
        if (activeBox < 5) {
          const next = [1, 2, 3]
            .map((offset) => activeBox + offset)
            .find((b) => b <= 4 && (s.boxes[b] ?? 0) > 0)
          if (next) loadBox(next)
        }
      }).catch(() => {})
    } else {
      refreshStats()
    }
  }

  function masterCurrent() {
    const card = cards[index]
    masterCard(courseId, deckId, card.cardIndex).then(() => {
      setCards(cards.filter((c) => c.cardIndex !== card.cardIndex))
      refreshStats()
    }).catch(() => {})
  }

  useEffect(() => {
    refreshStats()
    loadBox(1)
  }, [courseId, deckId])

  return { boxes, activeBox, cards, index, known, unknown, loadBox, answer, masterCurrent }
}
