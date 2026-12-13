import { useCallback, useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { getStory } from '../api/contentApi'
import { saveProgress } from '../api/progressApi'
import { useBack } from '../hooks/useBack'
import AppShell from '../components/layout/AppShell'
import SessionBar from '../components/layout/SessionBar'
import QuizView from '../components/quiz/QuizView'
import { bareWords } from '../components/story/words'
import { listeningId } from './StoriesPage'

const DISTRACTORS = 3

function shuffle(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Pytanie na kazde zdanie: kafelki = slowa zdania + kilka slow z innych zdan opowiesci (bez powtorek). */
function listeningQuestions(story) {
  const all = story.sentences.map((s) => bareWords(s.text))
  return story.sentences.map((s, i) => {
    const own = all[i]
    const lower = new Set(own.map((w) => w.toLowerCase()))
    const pool = [...new Set(all.flat().filter((w) => !lower.has(w.toLowerCase())))]
    return {
      type: 'sentence_tiles',
      prompt: 'Słuchanie',
      question: 'Ułóż usłyszane zdanie',
      text: s.text,
      lang: story.lang,
      audio: s.audio,
      audioSlow: s.audioSlow,
      correct: own,
      tiles: shuffle([...own, ...shuffle(pool).slice(0, DISTRACTORS)]),
    }
  })
}

/** Sluchanie: zdania opowiesci po kolei (w losowej kolejnosci), skladane z kafelkow; wynik zapisany w postepie. */
export default function StoryListening() {
  const { courseId, storyId } = useParams()
  const title = useLocation().state?.title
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

  const topbar = <SessionBar title={title ? `Słuchanie · ${title}` : 'Słuchanie'} onClose={exit} />
  return (
    <AppShell variant="session" topbar={topbar}>
      {error && <p className="error-text">{error}</p>}
      {!questions && !error && <p className="empty">Ładowanie...</p>}
      {questions && (
        <QuizView key={round} questions={questions} onComplete={complete} onExit={exit} exitLabel="← Wróć"
          restartLabel="Jeszcze raz" onRestart={() => setRound((r) => r + 1)} />
      )}
    </AppShell>
  )
}
