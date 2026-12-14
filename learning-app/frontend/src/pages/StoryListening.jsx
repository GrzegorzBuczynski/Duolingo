import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { getStory } from '../api/contentApi'
import { saveProgress } from '../api/progressApi'
import { useCourse } from '../state/courses'
import { visibleStories } from '../state/pathView'
import { useBack } from '../hooks/useBack'
import AppShell from '../components/layout/AppShell'
import SessionBar from '../components/layout/SessionBar'
import QuizView from '../components/quiz/QuizView'
import { bareWords, wordKey } from '../components/story/words'
import { shuffle } from '../utils/shuffle'
import { listeningId } from './StoriesPage'

const DISTRACTORS = 3

/** Pytanie na kazde zdanie: kafelki = slowa zdania + kilka slow z innych zdan opowiesci (bez powtorek). */
function listeningQuestions(story) {
  const all = story.sentences.map((s) => bareWords(s.text))
  return story.sentences.map((s, i) => {
    const own = all[i]
    const lower = new Set(own.map((w) => w.toLowerCase()))
    const pool = [...new Set(all.flat().filter((w) => !lower.has(w.toLowerCase())))]
    const tiles = shuffle([...own, ...shuffle(pool).slice(0, DISTRACTORS)])
    return {
      type: 'sentence_tiles',
      prompt: 'Słuchanie',
      question: 'Ułóż usłyszane zdanie',
      text: s.text,
      translation: s.translation,
      lang: story.lang,
      audio: s.audio,
      audioSlow: s.audioSlow,
      correct: own,
      tiles,
      tileAudio: Object.fromEntries(tiles.map((w) => [w, story.glossary[wordKey(w)]?.audio])),
    }
  })
}

/** Sluchanie: zdania opowiesci po kolei (w losowej kolejnosci), skladane z kafelkow; wynik zapisany w postepie. */
export default function StoryListening() {
  const { courseId, storyId } = useParams()
  const title = useLocation().state?.title
  const navigate = useNavigate()
  const { course } = useCourse(courseId)
  const exit = useBack(`/c/${courseId}/stories?mode=listen`)
  const [questions, setQuestions] = useState(null)
  const [error, setError] = useState('')
  const [round, setRound] = useState(0)

  useEffect(() => {
    setQuestions(null)
    getStory(courseId, storyId)
      .then((story) => setQuestions(shuffle(listeningQuestions(story))))
      .catch(() => setError('Nie udało się pobrać opowieści.'))
  }, [courseId, storyId, round])

  const complete = useCallback((result) => {
    saveProgress(courseId, listeningId(storyId), true, result.accuracy).catch(() => {})
  }, [courseId, storyId])

  // Nastepna opowiesc z widocznych poziomow listy (brak po ostatniej); zastepuje biezaca w historii - "Wroc" prowadzi na liste
  const next = useMemo(() => {
    const stories = course?.stories ?? []
    const i = stories.findIndex((s) => s.id === storyId)
    const visible = course ? visibleStories(course) : []
    const story = i >= 0 ? stories.slice(i + 1).find((s) => visible.includes(s)) : null
    return story && {
      label: 'Następna lekcja',
      onClick: () => navigate(`/c/${courseId}/stories/${story.id}/listen`, { replace: true, state: { title: story.title } }),
    }
  }, [course, courseId, storyId, navigate])

  const topbar = <SessionBar title={title ? `Słuchanie · ${title}` : 'Słuchanie'} onClose={exit} />
  return (
    <AppShell variant="session" topbar={topbar}>
      {error && <p className="error-text">{error}</p>}
      {!questions && !error && <p className="empty">Ładowanie...</p>}
      {questions && (
        <QuizView key={`${storyId}-${round}`} questions={questions} onComplete={complete}
          place={title ? `Słuchanie · ${title}` : 'Słuchanie'}
          restartLabel="Jeszcze raz" onRestart={() => setRound((r) => r + 1)} next={next} />
      )}
    </AppShell>
  )
}
