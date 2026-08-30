import { useEffect, useRef } from 'react'

function isUnlocked(lessons, index, progress, courseId) {
  if (index === 0) return true
  const prev = lessons[index - 1]
  return Boolean(progress[courseId]?.[prev.id]?.completed)
}

function findLastCompletedId(course, progress) {
  let last = null
  course.lessons.forEach((lesson) => {
    if (progress[course.id]?.[lesson.id]?.completed) last = lesson.id
  })
  return last
}

function LessonNode({ index, unlocked, prog, onStart, innerRef }) {
  return (
    <div
      ref={innerRef}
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
  const lastDoneRef = useRef(null)
  const lastDoneId = findLastCompletedId(course, progress)

  useEffect(() => {
    lastDoneRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [course.id, lastDoneId])

  return (
    <div className="tree">
      {course.lessons.map((lesson, index) => (
        <LessonNode
          key={lesson.id}
          index={index}
          innerRef={lesson.id === lastDoneId ? lastDoneRef : undefined}
          unlocked={isUnlocked(course.lessons, index, progress, course.id)}
          prog={progress[course.id]?.[lesson.id]}
          onStart={() => onStart(course.id, lesson.id)}
        />
      ))}
    </div>
  )
}
