import apiClient from './client'

export async function getCourses() {
  const res = await apiClient.get('/courses')
  return res.data
}

export async function getLesson(courseId, lessonId) {
  const res = await apiClient.get(`/courses/${courseId}/lessons/${lessonId}`)
  return res.data
}

/** Opowiesc: { id, title, lang, sentences: [{text, translation, audio, audioSlow}], glossary: {klucz: {t, audio}} } */
export async function getStory(courseId, storyId) {
  const res = await apiClient.get(`/courses/${courseId}/stories/${storyId}`)
  return res.data
}
