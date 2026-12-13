import axios from 'axios'

/**
 * Sesja w ciasteczku httpOnly (wysylane automatycznie); CSRF: axios odsyla ciasteczko XSRF-TOKEN
 * w naglowku X-XSRF-TOKEN przy zadaniach do tego samego adresu.
 */
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Sesja wygasla albo brak logowania -> ekran logowania (bez petli na samym ekranie i zadaniach /auth)
apiClient.interceptors.response.use(undefined, (error) => {
  const url = error.config?.url ?? ''
  if (error.response?.status === 401 && !url.startsWith('/auth/') && window.location.pathname !== '/login') {
    window.location.assign('/login')
  }
  return Promise.reject(error)
})

export default apiClient
