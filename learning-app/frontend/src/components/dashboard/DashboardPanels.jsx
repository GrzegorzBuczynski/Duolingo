import LessonTree from './LessonTree'
import CourseList from './CourseList'
import DifficultyPanel from './DifficultyPanel'
import SettingsPanel from './SettingsPanel'
import DeckList from '../flashcards/DeckList'

export default function DashboardPanels({
  activeTab,
  courses,
  currentCourse,
  progress,
  settings,
  onSelectCourse,
  onToggleType,
  onStartLesson,
  onProgressChanged,
}) {
  if (activeTab === 'courses') {
    return <CourseList courses={courses} currentCourseId={currentCourse?.id} onSelect={onSelectCourse} />
  }
  if (activeTab === 'difficulty') {
    return <DifficultyPanel settings={settings} onToggle={onToggleType} />
  }
  if (activeTab === 'settings') {
    return <SettingsPanel progress={progress} settings={settings} onChanged={onProgressChanged} />
  }
  if (!currentCourse) return <p>Ładowanie kursów...</p>
  if (currentCourse.decks?.length) {
    return <DeckList courseId={currentCourse.id} decks={currentCourse.decks} />
  }
  return <LessonTree course={currentCourse} progress={progress} onStart={onStartLesson} />
}
