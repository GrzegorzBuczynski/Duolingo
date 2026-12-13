import apiClient from './client'

/**
 * { username (null = niezalogowany), registrationOpen, demoClaimable, inviteRequired } - ustawia tez ciasteczko
 * XSRF-TOKEN. inviteRequired - nowe konto tylko z kodem zaproszenia (przelacznik wlasciciela).
 */
export async function getAuthStatus() {
  const res = await apiClient.get('/auth/status')
  return res.data
}

export async function login(username, password) {
  const res = await apiClient.post('/auth/login', { username, password })
  return res.data
}

/** claimDemo - przejecie postepow z konta "demo" (tylko gdy status.demoClaimable); inviteCode - kod zaproszenia. */
export async function register(username, password, claimDemo, inviteCode) {
  const res = await apiClient.post('/auth/register', { username, password, claimDemo, inviteCode })
  return res.data
}

/** Po zmianie serwer wylogowuje pozostale urzadzenia tego konta. */
export async function changePassword(currentPassword, newPassword) {
  await apiClient.put('/users/me/password', { currentPassword, newPassword })
}

export async function logout() {
  await apiClient.post('/auth/logout')
}
