import { useEffect, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { getStory } from '../api/contentApi'
import { saveProgress } from '../api/progressApi'
import { useBack } from '../hooks/useBack'
import AppShell from '../components/layout/AppShell'
import SessionBar from '../components/layout/SessionBar'
import { tokens } from '../components/story/words'
import { speak, stopSpeech } from '../utils/speech'

/**
 * Czytanie ze sluchaniem: zdania opowiesci w jezyku nauki, kazde z przyciskiem odtwarzania.
 * Klik w slowo - dymek z tlumaczeniem + nagranie slowa (w dymku przycisk powtorki); klik poza dymkiem go zwija.
 * "Ukończ" zapisuje opowiesc jako przesluchana (postep lekcji: lessonId = id opowiesci).
 */
export default function StoryReader() {
  const { courseId, storyId } = useParams()
  const title = useLocation().state?.title
  const exit = useBack(`/c/${courseId}/stories`)
  const [story, setStory] = useState(null)
  const [error, setError] = useState('')
  const [bubble, setBubble] = useState(null) // { key, sentence, index, align }
  const [playing, setPlaying] = useState(null) // indeks odtwarzanego zdania
  const [shown, setShown] = useState(() => new Set()) // zdania z widocznym tlumaczeniem
  const stopAll = useRef(false)

  useEffect(() => {
    getStory(courseId, storyId).then(setStory).catch(() => setError('Nie udało się pobrać opowieści.'))
    return () => {
      stopAll.current = true
      stopSpeech()
    }
  }, [courseId, storyId])

  // Klik poza dymkiem zwija go (dymek i slowa zatrzymuja propagacje)
  useEffect(() => {
    if (!bubble) return undefined
    const close = () => setBubble(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [bubble])

  function playWord(key) {
    speak({ url: story.glossary[key]?.audio, text: key, lang: story.lang })
  }

  // Dymek przy slowie z brzegu ekranu wyrownany do tej krawedzi, zeby sie miescil
  function openWord(e, key, sentence, index) {
    e.stopPropagation()
    const { left, right } = e.currentTarget.getBoundingClientRect()
    const align = left < 130 ? 'left' : window.innerWidth - right < 130 ? 'right' : ''
    setBubble({ key, sentence, index, align })
    playWord(key)
  }

  async function playSentence(i) {
    setPlaying(i)
    const s = story.sentences[i]
    await speak({ url: s.audio, text: s.text, lang: story.lang })
    setPlaying((p) => (p === i ? null : p))
  }

  async function playAll() {
    stopAll.current = false
    for (let i = 0; i < story.sentences.length && !stopAll.current; i++) {
      await playSentence(i)
    }
  }

  function toggleTranslation(i) {
    setShown((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }

  function finish() {
    saveProgress(courseId, storyId, true, 100).catch(() => {}).finally(exit)
  }

  const topbar = <SessionBar title={story?.title ?? title ?? 'Opowieść'} onClose={exit} />

  return (
    <AppShell variant="session" topbar={topbar}>
      {error && <p className="error-text">{error}</p>}
      {!story && !error && <p className="empty">Ładowanie...</p>}
      {story && (
        <div className="story">
          <p className="hint">Dotknij słowa, żeby zobaczyć tłumaczenie. ▶ czyta zdanie.</p>
          {story.sentences.map((s, i) => (
            <div key={i} className={`story-sentence ${playing === i ? 'playing' : ''}`}>
              <p className="story-text">
                {tokens(s.text).map((t, j) => (t.key ? (
                  <span key={j} className="story-word-wrap">
                    <button className={`story-word ${bubble?.sentence === i && bubble?.index === j ? 'open' : ''}`}
                      onClick={(e) => openWord(e, t.key, i, j)}>{t.raw}</button>
                    {bubble?.sentence === i && bubble?.index === j && (
                      <span className={`word-bubble ${bubble.align}`} role="dialog" onClick={(e) => e.stopPropagation()}>
                        <span className="word-bubble-text">{story.glossary[t.key]?.t ?? '—'}</span>
                        <button className="word-bubble-play" aria-label={`Odtwórz ${t.raw}`} onClick={() => playWord(t.key)}>🔊</button>
                      </span>
                    )}
                  </span>
                ) : <span key={j}>{t.raw}</span>)).reduce((acc, el, j) => (j ? [...acc, ' ', el] : [el]), [])}
                <button className="story-play" aria-label={`Odtwórz zdanie ${i + 1}`} onClick={() => playSentence(i)}>▶</button>
              </p>
              <button className="story-toggle" onClick={() => toggleTranslation(i)}>
                {shown.has(i) ? 'Ukryj tłumaczenie' : 'Tłumaczenie'}
              </button>
              {shown.has(i) && <p className="story-translation">{s.translation}</p>}
            </div>
          ))}
          <div className="row-actions">
            <button className="btn" onClick={playAll}>▶ Odtwórz całość</button>
            <button className="btn primary" onClick={finish}>Ukończ</button>
          </div>
        </div>
      )}
    </AppShell>
  )
}
