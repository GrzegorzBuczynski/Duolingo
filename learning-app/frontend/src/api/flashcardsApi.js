import apiClient from './client'

const base = (courseId, deckId) => `/flashcards/${courseId}/${deckId}`

/**
 * track - sciezka postepu z wlasnymi kontenerami i przebiegami: 'cards' (Fiszki i Pary, domyslnie)
 * albo 'type' (Wpisywanie).
 */
export const TRACKS = { cards: 'cards', type: 'type' }

/**
 * Karty do nauki: { round, boxes, cards }.
 * Bez box - biezacy przebieg (POST: ukonczony przebieg przechodzi w nastepny, K1 dopelniany do pojemnosci);
 * min - gdy w przebiegu zostalo mniej kart, dolaczany jest nastepny (Pary potrzebuja pelnego zestawu).
 * Z box - wszystkie karty wybranego kontenera od poczatku (K1 najpierw dopelniany jak na starcie przebiegu).
 */
export async function startSession(courseId, deckId, capacity, box, min, track = TRACKS.cards) {
  const res = await apiClient.post(`${base(courseId, deckId)}/session`, null, { params: { capacity, box, min, track } })
  return res.data
}

export async function sendAnswer(courseId, deckId, cardId, known, track = TRACKS.cards) {
  const res = await apiClient.post(`${base(courseId, deckId)}/answer`, { cardId, known }, { params: { track } })
  return res.data
}

export async function excludeCard(courseId, deckId, cardId, track = TRACKS.cards) {
  const res = await apiClient.post(`${base(courseId, deckId)}/exclude`, { cardId }, { params: { track } })
  return res.data
}

export async function restoreCard(courseId, deckId, cardId, track = TRACKS.cards) {
  const res = await apiClient.post(`${base(courseId, deckId)}/restore`, { cardId }, { params: { track } })
  return res.data
}

export async function getExcluded(courseId, deckId, track = TRACKS.cards) {
  const res = await apiClient.get(`${base(courseId, deckId)}/excluded`, { params: { track } })
  return res.data
}

/**
 * { total, newCards, boxes: {1..4}, refill, excluded, round, roundBoxes, remaining, lastReviewedAt }
 * boxes[1] zawiera refill - nowe karty, ktore wejda do K1 na starcie najblizszego przebiegu.
 */
export async function getDeckStats(courseId, deckId, capacity) {
  const res = await apiClient.get(`${base(courseId, deckId)}/stats`, { params: { capacity } })
  return res.data
}

/** { [deckId]: statystyki jak w getDeckStats } */
export async function getCourseStats(courseId, capacity, track = TRACKS.cards) {
  const res = await apiClient.get(`/flashcards/${courseId}/stats`, { params: { capacity, track } })
  return res.data
}
