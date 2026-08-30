export default function CourseList({ courses, currentCourseId, onSelect }) {
  return (
    <div className="course-list">
      {courses.map((course) => (
        <div
          key={course.id}
          className={`course-item ${course.id === currentCourseId ? 'active' : ''}`}
          onClick={() => onSelect(course.id)}
        >
          {course.icon} {course.name}
        </div>
      ))}
    </div>
  )
}
