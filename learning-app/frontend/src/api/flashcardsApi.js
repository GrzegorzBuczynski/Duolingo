import apiClient from './client'

const base = (courseId, deckId) => `/flashcards/${courseId}/${deckId}`

/**
 * Karty do nauki: { round, boxes, cards }.
 * Bez box - biezacy przebieg (POST: ukonczony przebieg przechodzi w nastepny, K1 dopelniany do pojemnosci).
 * Z box - wszystkie karty wybranego kontenera od poczatku.
 */
export async function startSession(courseId, deckId, capacity, box) {
  const res = await apiClient.post(`${base(courseId, deckId)}/session`, null, { params: { capacity, box } })
  return res.data
}

export async function sendAnswer(courseId, deckId, cardId, known) {
  const res = await apiClient.post(`${base(courseId, deckId)}/answer`, { cardId, known })
  return res.data
}

export async function excludeCard(courseId, deckId, cardId) {
  const res = await apiClient.post(`${base(courseId, deckId)}/exclude`, { cardId })
  return res.data
}

export async function restoreCard(courseId, deckId, cardId) {
  const res = await apiClient.post(`${base(courseId, deckId)}/restore`, { cardId })
  return res.data
}

export async function getExcluded(courseId, deckId) {
  const res = await apiClient.get(`${base(courseId, deckId)}/excluded`)
  return res.data
}

/** Losowe karty do Par i Wpisywania - nie zmieniaja kontenerow. */
export async function getPractice(courseId, deckId, limit) {
  const res = await apiClient.get(`${base(courseId, deckId)}/practice`, { params: { limit } })
  return res.data
}

/** { total, newCards, boxes: {1..4}, excluded, round, roundBoxes, remaining, lastReviewedAt } */
export async function getDeckStats(courseId, deckId, capacity) {
  const res = await apiClient.get(`${base(courseId, deckId)}/stats`, { params: { capacity } })
  return res.data
}

/** { [deckId]: statystyki jak w getDeckStats } */
export async function getCourseStats(courseId, capacity) {
  const res = await apiClient.get(`/flashcards/${courseId}/stats`, { params: { capacity } })
  return res.data
}
