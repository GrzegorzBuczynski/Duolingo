import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDashboardData } from '../hooks/useDashboardData'
import { loadSettings, saveSettings } from '../state/settings'
import TabBar from '../components/dashboard/TabBar'
import DashboardPanels from '../components/dashboard/DashboardPanels'

export default function Dashboard() {
  const navigate = useNavigate()
  const { courses, progress, error, reloadProgress } = useDashboardData()
  const [settings, setSettings] = useState(loadSettings())
  const [currentCourseId, setCurrentCourseId] = useState(null)
  const [activeTab, setActiveTab] = useState('lessons')

  function toggleType(type) {
    const types = settings.types.includes(type)
      ? settings.types.filter((t) => t !== type)
      : [...settings.types, type]
    const next = { ...settings, types }
    setSettings(next)
    saveSettings(next)
  }

  const currentCourse = courses.find((c) => c.id === currentCourseId)
  if (error) return <div className="container"><p>{error}</p></div>

  return (
    <div className="container">
      <div className="header"><strong>MojeLingo</strong></div>
      <TabBar active={activeTab} onSelect={setActiveTab} />
      <div id="mainView">
        <DashboardPanels
          activeTab={activeTab}
          courses={courses}
          currentCourse={currentCourse}
          progress={progress}
          settings={settings}
          onSelectCourse={setCurrentCourseId}
          onToggleType={toggleType}
          onStartLesson={(cid, lid) => navigate(`/lesson/${cid}/${lid}`)}
          onProgressChanged={reloadProgress}
        />
      </div>
    </div>
  )
}
