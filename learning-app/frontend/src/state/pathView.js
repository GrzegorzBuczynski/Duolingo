import { PATH_KEY, pushPreferences } from './preferences'

/**
 * Widok Sciezki per kurs: wybrany poziom (filtr dzialow) i ostatnio wybrana pozycja (przewiniecie po wejsciu).
 * Takze filtr listy opowiesci: hiddenStoryLevels - ukryte poziomy (nowy poziom jest domyslnie widoczny),
 * i listy czasownikow: hiddenVerbLevels (bez zapisu - widoczny tylko najlatwiejszy poziom).
 * W localStorage jako kopia konta (state/preferences.js): { [courseId]: { level, last, hiddenStoryLevels, hiddenVerbLevels } }.
 */
function loadAll() {
  try {
    return JSON.parse(localStorage.getItem(PATH_KEY)) || {}
  } catch (e) {
    return {}
  }
}

export function loadPathView(courseId) {
  return loadAll()[courseId] ?? {}
}

export function savePathView(courseId, patch) {
  const all = loadAll()
  all[courseId] = { ...all[courseId], ...patch }
  try {
    localStorage.setItem(PATH_KEY, JSON.stringify(all))
  } catch (e) {
    // brak localStorage - widok dziala do odswiezenia strony
  }
  pushPreferences()
}

/** Opowiesci widoczne na liscie wedlug filtra poziomow (opowiesc bez poziomu - zawsze). */
export function visibleStories(course, hidden = loadPathView(course.id).hiddenStoryLevels ?? []) {
  return (course.stories ?? []).filter((s) => !hidden.includes(s.level))
}

/** Poziomy kursu w kolejnosci sciezki; dzialy bez poziomu (np. kurs programowania) - brak filtra. */
export function pathLevels(course) {
  return [...new Set(course.path.map((u) => u.level).filter(Boolean))]
}

export function levelOfLesson(course, lessonId) {
  return course.path.find((u) => u.lessons.some((l) => l.id === lessonId))?.level ?? null
}

/** Otwarcie pozycji sciezki: zapamietana jako ostatnia, a jej poziom jako wybrany. */
export function rememberPathItem(course, lessonId) {
  const level = levelOfLesson(course, lessonId)
  savePathView(course.id, level ? { last: lessonId, level } : { last: lessonId })
}
