import apiClient from './client'

export async function getCourses() {
  const res = await apiClient.get('/courses')
  return res.data
}

export async function getLesson(courseId, lessonId) {
  const res = await apiClient.get(`/courses/${courseId}/lessons/${lessonId}`)
  return res.data
}
