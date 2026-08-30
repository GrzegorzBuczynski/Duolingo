import apiClient from './client'

export async function getProgress() {
  const res = await apiClient.get('/progress')
  return res.data
}

export async function saveProgress(courseId, lessonId, completed, accuracy) {
  const res = await apiClient.put('/progress', { courseId, lessonId, completed, accuracy })
  return res.data
}

export async function resetProgress() {
  await apiClient.delete('/progress')
}

// Zamienia liste wpisow z backendu na mape { [courseId]: { [lessonId]: {completed, accuracy} } }
export function toProgressMap(list) {
  const map = {}
  list.forEach((p) => {
    if (!map[p.courseId]) map[p.courseId] = {}
    map[p.courseId][p.lessonId] = { completed: p.completed, accuracy: p.accuracy }
  })
  return map
}
