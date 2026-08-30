import LessonTree from './LessonTree'
import CourseList from './CourseList'
import DifficultyPanel from './DifficultyPanel'
import SettingsPanel from './SettingsPanel'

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
  const cls = (tab) => `panel ${activeTab === tab ? 'show' : ''}`

  return (
    <>
      <div className={cls('lessons')}>
        {currentCourse && (
          <LessonTree course={currentCourse} progress={progress} onStart={onStartLesson} />
        )}
      </div>
      <div className={cls('courses')}>
        <CourseList courses={courses} currentCourseId={currentCourse?.id} onSelect={onSelectCourse} />
      </div>
      <div className={cls('difficulty')}>
        <DifficultyPanel settings={settings} onToggle={onToggleType} />
      </div>
      <div className={cls('settings')}>
        <SettingsPanel progress={progress} settings={settings} onChanged={onProgressChanged} />
      </div>
    </>
  )
}
