import apiClient from './client'

export async function getUserMe() {
  const res = await apiClient.get('/users/me')
  return res.data
}

export async function saveLastCourse(courseId) {
  const res = await apiClient.put('/users/me/last-course', { courseId })
  return res.data
}
