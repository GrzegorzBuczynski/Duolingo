import apiClient from './client'

// Kody zaproszen - tylko wlasciciel (backend: rola OWNER)

/** [{ id, hint, note, createdAt, expiresAt, status: active|used|expired|revoked, usedBy, usedAt }] */
export async function getInvites() {
  const res = await apiClient.get('/invites')
  return res.data
}

/** days: null = bez terminu. Zwraca jawne kody - widoczne tylko w tej odpowiedzi. */
export async function generateInvites(count, days, note) {
  const res = await apiClient.post('/invites', { count, days, note })
  return res.data.codes
}

export async function revokeInvite(id) {
  await apiClient.delete(`/invites/${id}`)
}

export async function getInviteSettings() {
  const res = await apiClient.get('/invites/settings')
  return res.data
}

export async function setInviteRequired(inviteRequired) {
  const res = await apiClient.put('/invites/settings', { inviteRequired })
  return res.data
}
