import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home.jsx'
import CourseHome from './pages/CourseHome.jsx'
import PathPage from './pages/PathPage.jsx'
import DecksPage from './pages/DecksPage.jsx'
import Flashcards from './pages/Flashcards.jsx'
import Practice from './pages/Practice.jsx'
import ExcludedPage from './pages/ExcludedPage.jsx'
import Lesson from './pages/Lesson.jsx'
import StoriesPage from './pages/StoriesPage.jsx'
import StoryReader from './pages/StoryReader.jsx'
import StoryListening from './pages/StoryListening.jsx'
import VerbsPage from './pages/VerbsPage.jsx'
import VerbPage from './pages/VerbPage.jsx'
import Stats from './pages/Stats.jsx'
import Profile from './pages/Profile.jsx'
import Settings from './pages/Settings.jsx'
import InvitesPage from './pages/InvitesPage.jsx'
import PasswordPage from './pages/PasswordPage'
import FeedbackPage from './pages/FeedbackPage.jsx'
import ReportsPage from './pages/ReportsPage.jsx'
import SourcesPage from './pages/SourcesPage.jsx'
import Login from './pages/Login.jsx'
import AuthGate from './components/layout/AuthGate.jsx'

function App() {
  return (
    <Routes>
      <Route element={<AuthGate />}>
        <Route path="/" element={<Home />} />
        <Route path="/c/:courseId" element={<CourseHome />} />
        <Route path="/c/:courseId/path" element={<PathPage />} />
        <Route path="/c/:courseId/decks" element={<DecksPage />} />
        <Route path="/c/:courseId/decks/:deckId/cards" element={<Flashcards />} />
        <Route path="/c/:courseId/decks/:deckId/pairs" element={<Practice key="pairs" mode="pairs" />} />
        <Route path="/c/:courseId/decks/:deckId/type" element={<Practice key="type" mode="type" />} />
        <Route path="/c/:courseId/decks/:deckId/excluded" element={<ExcludedPage />} />
        <Route path="/c/:courseId/lesson/:lessonId" element={<Lesson />} />
        <Route path="/c/:courseId/stories" element={<StoriesPage />} />
        <Route path="/c/:courseId/stories/:storyId" element={<StoryReader />} />
        <Route path="/c/:courseId/stories/:storyId/listen" element={<StoryListening />} />
        <Route path="/c/:courseId/verbs" element={<VerbsPage />} />
        <Route path="/c/:courseId/verbs/:verbId" element={<VerbPage />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/settings" element={<Settings />} />
        <Route path="/profile/invites" element={<InvitesPage />} />
        <Route path="/profile/password" element={<PasswordPage />} />
        <Route path="/profile/feedback" element={<FeedbackPage />} />
        <Route path="/profile/reports" element={<ReportsPage />} />
        <Route path="/profile/sources" element={<SourcesPage />} />
      </Route>
      <Route path="/login" element={<Login />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
