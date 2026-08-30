import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDashboardData } from '../hooks/useDashboardData'
import { loadSettings, saveSettings } from '../state/settings'
import { saveLastCourse } from '../api/userApi'
import AppShell from '../components/layout/AppShell'
import TabBar from '../components/dashboard/TabBar'
import DashboardPanels from '../components/dashboard/DashboardPanels'

export default function Dashboard() {
  const navigate = useNavigate()
  const { courses, progress, initialCourseId, error, reloadProgress } = useDashboardData()
  const [settings, setSettings] = useState(loadSettings())
  const [currentCourseId, setCurrentCourseId] = useState(null)
  const [activeTab, setActiveTab] = useState('lessons')

  useEffect(() => {
    if (initialCourseId) setCurrentCourseId(initialCourseId)
  }, [initialCourseId])

  function toggleType(type) {
    const types = settings.types.includes(type)
      ? settings.types.filter((t) => t !== type)
      : [...settings.types, type]
    const next = { ...settings, types }
    setSettings(next)
    saveSettings(next)
  }

  function selectCourse(id) {
    setCurrentCourseId(id)
    saveLastCourse(id).catch(() => {})
  }

  const currentCourse = courses.find((c) => c.id === currentCourseId)
  const startLesson = (cid, lid) => navigate(`/lesson/${cid}/${lid}`)
  const topbar = <TabBar active={activeTab} onSelect={setActiveTab} />

  if (error) {
    return <AppShell topbarContent={topbar}><p>{error}</p></AppShell>
  }

  return (
    <AppShell topbarContent={topbar}>
      <DashboardPanels
        activeTab={activeTab}
        courses={courses}
        currentCourse={currentCourse}
        progress={progress}
        settings={settings}
        onSelectCourse={selectCourse}
        onToggleType={toggleType}
        onStartLesson={startLesson}
        onProgressChanged={reloadProgress}
      />
    </AppShell>
  )
}
