import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home.jsx'
import CourseHome from './pages/CourseHome.jsx'
import PathPage from './pages/PathPage.jsx'
import DecksPage from './pages/DecksPage.jsx'
import Flashcards from './pages/Flashcards.jsx'
import Practice from './pages/Practice.jsx'
import ExcludedPage from './pages/ExcludedPage.jsx'
import Lesson from './pages/Lesson.jsx'
import Stats from './pages/Stats.jsx'
import Profile from './pages/Profile.jsx'
import Settings from './pages/Settings.jsx'
import Login from './pages/Login.jsx'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/c/:courseId" element={<CourseHome />} />
      <Route path="/c/:courseId/path" element={<PathPage />} />
      <Route path="/c/:courseId/decks" element={<DecksPage />} />
      <Route path="/c/:courseId/decks/:deckId/cards" element={<Flashcards />} />
      <Route path="/c/:courseId/decks/:deckId/pairs" element={<Practice key="pairs" mode="pairs" />} />
      <Route path="/c/:courseId/decks/:deckId/type" element={<Practice key="type" mode="type" />} />
      <Route path="/c/:courseId/decks/:deckId/excluded" element={<ExcludedPage />} />
      <Route path="/c/:courseId/lesson/:lessonId" element={<Lesson />} />
      <Route path="/stats" element={<Stats />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/profile/settings" element={<Settings />} />
      <Route path="/login" element={<Login />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
