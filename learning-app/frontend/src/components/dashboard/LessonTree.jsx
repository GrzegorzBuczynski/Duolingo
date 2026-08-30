function isUnlocked(lessons, index, progress, courseId) {
  if (index === 0) return true
  const prev = lessons[index - 1]
  return Boolean(progress[courseId]?.[prev.id]?.completed)
}

function LessonNode({ index, unlocked, prog, onStart }) {
  return (
    <div
      className={`node ${prog?.completed ? 'completed' : ''}`}
      style={{ opacity: unlocked ? 1 : 0.5 }}
      onClick={unlocked ? onStart : undefined}
    >
      {index + 1}
      <span className="tooltip">
        {prog?.completed ? `Poprawność: ${prog.accuracy}%` : 'Nieukończona'}
      </span>
    </div>
  )
}

export default function LessonTree({ course, progress, onStart }) {
  return (
    <div className="tree">
      {course.lessons.map((lesson, index) => (
        <LessonNode
          key={lesson.id}
          index={index}
          unlocked={isUnlocked(course.lessons, index, progress, course.id)}
          prog={progress[course.id]?.[lesson.id]}
          onStart={() => onStart(course.id, lesson.id)}
        />
      ))}
    </div>
  )
}
