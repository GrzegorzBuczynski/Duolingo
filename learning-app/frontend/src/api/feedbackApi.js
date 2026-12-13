import apiClient from './client'

/** { note, reports: [{ id, kind, text, context, createdAt }] } - wlasne, jeszcze nierozpatrzone */
export async function getMyFeedback() {
  const res = await apiClient.get('/feedback')
  return res.data
}

/** Pusty tekst usuwa uwagi. */
export async function saveNote(text) {
  await apiClient.put('/feedback/note', { text })
}

/** kind: ui | audio | typo | other; context - miejsce zgloszenia (components/report/place.js) */
export async function sendReport(kind, text, context) {
  await apiClient.post('/feedback/reports', { kind, text, context })
}

export async function withdrawReport(id) {
  await apiClient.delete(`/feedback/reports/${id}`)
}

// Ponizej tylko wlasciciel (backend: rola OWNER)

/** Wszystkie uwagi i zgloszenia, najpierw otwarte (doneAt null). */
export async function getAllFeedback() {
  const res = await apiClient.get('/feedback/all')
  return res.data
}

export async function markFeedbackDone(id) {
  await apiClient.put(`/feedback/all/${id}/done`)
}

export async function deleteFeedback(id) {
  await apiClient.delete(`/feedback/all/${id}`)
}
