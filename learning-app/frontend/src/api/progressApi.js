import apiClient from './client'

export async function getProgress() {
  const res = await apiClient.get('/progress')
  return res.data
}

export async function saveProgress(courseId, lessonId, completed, accuracy) {
  const res = await apiClient.put('/progress', { courseId, lessonId, completed, accuracy })
  return res.data
}

/** Caly postep w kursie: lekcje, opowiesci, fiszki, pary i wpisywanie. */
export async function resetCourseProgress(courseId) {
  await apiClient.delete(`/progress/${encodeURIComponent(courseId)}`)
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
