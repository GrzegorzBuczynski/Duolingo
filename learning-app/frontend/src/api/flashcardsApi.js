import apiClient from './client'

export async function getSession(courseId, deckId, box) {
  const res = await apiClient.get(`/flashcards/${courseId}/${deckId}/session`, { params: { box } })
  return res.data
}

export async function sendAnswer(courseId, deckId, cardIndex, known) {
  const res = await apiClient.post(`/flashcards/${courseId}/${deckId}/answer`, { cardIndex, known })
  return res.data
}

export async function masterCard(courseId, deckId, cardIndex) {
  const res = await apiClient.post(`/flashcards/${courseId}/${deckId}/master`, { cardIndex })
  return res.data
}

export async function getStats(courseId, deckId) {
  const res = await apiClient.get(`/flashcards/${courseId}/${deckId}/stats`)
  return res.data
}
