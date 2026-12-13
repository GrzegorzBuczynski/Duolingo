import { saveSettings } from './settings'
import { saveProgress } from '../api/progressApi'

export function exportToFile(progress, settings) {
  const data = { progress, settings }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'mojelingo_zapis.json'
  a.click()
  URL.revokeObjectURL(url)
}

// Przyjmuje progress jako tablice wpisow (backend) LUB mape (stary format prototypu)
export async function applyImport(data) {
  if (data.settings?.types) saveSettings(data.settings)
  const entries = Array.isArray(data.progress)
    ? data.progress
    : Object.entries(data.progress || {}).flatMap(([courseId, lessons]) =>
        Object.entries(lessons).map(([lessonId, v]) => ({ courseId, lessonId, ...v })),
      )
  for (const p of entries) {
    if (p.courseId && p.lessonId) {
      await saveProgress(p.courseId, p.lessonId, Boolean(p.completed), Number(p.accuracy) || 0, true)
    }
  }
}
