import apiClient from './client'

/** { username (null = niezalogowany), registrationOpen, demoClaimable } - ustawia tez ciasteczko XSRF-TOKEN. */
export async function getAuthStatus() {
  const res = await apiClient.get('/auth/status')
  return res.data
}

export async function login(username, password) {
  const res = await apiClient.post('/auth/login', { username, password })
  return res.data
}

/** claimDemo - przejecie postepow z konta "demo" (tylko gdy status.demoClaimable). */
export async function register(username, password, claimDemo) {
  const res = await apiClient.post('/auth/register', { username, password, claimDemo })
  return res.data
}

export async function logout() {
  await apiClient.post('/auth/logout')
}
