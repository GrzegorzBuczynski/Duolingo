import apiClient from './client'

export async function getSession(courseId, deckId) {
  const res = await apiClient.get(`/flashcards/${courseId}/${deckId}/session`)
  return res.data
}

export async function sendAnswer(courseId, deckId, cardIndex, known) {
  const res = await apiClient.post(`/flashcards/${courseId}/${deckId}/answer`, { cardIndex, known })
  return res.data
}

export async function getStats(courseId, deckId) {
  const res = await apiClient.get(`/flashcards/${courseId}/${deckId}/stats`)
  return res.data
}
