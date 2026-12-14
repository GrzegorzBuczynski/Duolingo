import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { getStory } from '../api/contentApi'
import { saveProgress } from '../api/progressApi'
import { useBack } from '../hooks/useBack'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'
import ReportButton from '../components/report/ReportButton'
import { Bubble, StoryWord, useBubble } from '../components/story/WordBubble'
import { tokens } from '../components/story/words'
import VerbView from '../components/verbs/VerbView'
import { effectsOn } from '../state/settings'
import { speak, stopSpeech } from '../utils/speech'

const TRANSLATION = 'translation' // "indeks slowa" dymka z tlumaczeniem calego zdania

function TranslateIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 6h11M7.5 3v3M11 6c-1 4-4 7-8.500 8.500M4.500 6c1 3.500 3 6 6 7.500" />
      <path d="M12 21l4.500-11L21 21M13.500 17.500h6" />
    </svg>
  )
}

/**
 * Czytanie ze sluchaniem: opowiesc jako jeden tekst, zdania odslaniane po kolei ("Dalej" = nastepne zdanie
 * i jego nagranie). Na koncu zdania: odtwarzanie i tlumaczenie (w dymku). Klik w slowo - dymek z tlumaczeniem
 * + nagranie slowa; klik poza dymkiem go zwija. "Ukończ" (po ostatnim zdaniu) zapisuje opowiesc jako
 * przesluchana (postep lekcji: lessonId = id opowiesci).
 * Dymek czasownika ma przycisk odmiany: warstwa z VerbView nad opowiescia, jako wpis historii (location.state.verb),
 * wiec "Wroc" i przycisk wstecz telefonu wracaja do opowiesci w tym samym miejscu.
 */
export default function StoryReader() {
  const { courseId, storyId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { title, verb } = location.state ?? {}
  const exit = useBack(`/c/${courseId}/stories`)
  const [story, setStory] = useState(null)
  const [error, setError] = useState('')
  const [revealed, setRevealed] = useState(1) // ile zdan widac
  const [bubble, setBubble] = useBubble() // { sentence, index, key } - index slowa albo TRANSLATION
  const [playing, setPlaying] = useState(null) // indeks odtwarzanego zdania
  const [readingAll, setReadingAll] = useState(false)
  const run = useRef(0) // kazde nowe odtwarzanie uniewaznia poprzednie (takze czytanie calosci)
  const playingRef = useRef(null)

  useEffect(() => {
    let alive = true
    getStory(courseId, storyId)
      .then((s) => {
        if (!alive) return
        setStory(s)
        setRevealed(1)
        if (effectsOn()) playSentence(0, s)
      })
      .catch(() => alive && setError('Nie udało się pobrać opowieści.'))
    return () => {
      alive = false
      run.current++
      stopSpeech()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, storyId])

  // Czytane zdanie zawsze na ekranie
  useEffect(() => {
    playingRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [playing, revealed])

  function stopReading() {
    run.current++
    stopSpeech()
    setPlaying(null)
    setReadingAll(false)
  }

  function playWord(key) {
    stopReading()
    speak({ url: story.glossary[key]?.audio, text: key, lang: story.lang })
  }

  // Dzwiek po dotknieciu slowa - gdy dzwieki wlaczone; glosnik w dymku gra zawsze
  function openWord(key, sentence, index) {
    setBubble({ key, sentence, index })
    if (effectsOn()) playWord(key)
  }

  function openVerb(key) {
    stopReading()
    setBubble(null)
    navigate(location.pathname, { state: { ...location.state, verb: { id: story.glossary[key].verb, word: key } } })
  }

  function toggleTranslation(e, sentence) {
    e.stopPropagation()
    setBubble((b) => (b?.sentence === sentence && b.index === TRANSLATION ? null : { sentence, index: TRANSLATION }))
  }

  async function playSentence(i, from = story) {
    stopReading()
    const id = run.current
    const s = from.sentences[i]
    setPlaying(i)
    await speak({ url: s.audio, text: s.text, lang: from.lang })
    if (id === run.current) setPlaying(null)
  }

  async function readAll() {
    stopReading()
    const id = run.current
    setReadingAll(true)
    for (let i = 0; i < story.sentences.length; i++) {
      const s = story.sentences[i]
      setRevealed((n) => Math.max(n, i + 1))
      setPlaying(i)
      await speak({ url: s.audio, text: s.text, lang: story.lang })
      if (id !== run.current) return
    }
    setPlaying(null)
    setReadingAll(false)
  }

  function next() {
    setRevealed(revealed + 1)
    if (effectsOn()) playSentence(revealed)
    else stopReading()
  }

  function finish() {
    stopReading()
    saveProgress(courseId, storyId, true, 100).catch(() => {}).finally(exit)
  }

  function renderWord(t, sentence, index) {
    const gloss = story.glossary[t.key]
    return (
      <StoryWord token={t} gloss={gloss} place={`Opowieść · ${story.title}`} open={bubble?.sentence === sentence && bubble.index === index}
        onOpen={() => openWord(t.key, sentence, index)} onPlay={() => playWord(t.key)}
        onConjugate={gloss?.verb && (() => openVerb(t.key))} />
    )
  }

  function renderSentence(s, i) {
    const words = tokens(s.text)
    const open = bubble?.sentence === i && bubble.index === TRANSLATION
    return (
      <span key={i}>
        <span ref={playing === i ? playingRef : null} className={`story-sentence ${playing === i ? 'playing' : ''}`}>
          {words.map((t, j) => <span key={j}>{renderWord(t, i, j)} </span>)}
          <span className="story-end">
            <button className="story-btn play" aria-label={`Odtwórz zdanie ${i + 1}`} onClick={() => playSentence(i)}>▶</button>
            <span className="story-word-wrap">
              <button className={`story-btn ${open ? 'open' : ''}`} aria-label={`Tłumaczenie zdania ${i + 1}`}
                aria-expanded={open} onClick={(e) => toggleTranslation(e, i)}><TranslateIcon /></button>
              {open && (
                <Bubble><span className="word-bubble-text">{s.translation}</span></Bubble>
              )}
            </span>
          </span>
        </span>{' '}
      </span>
    )
  }

  // Zgloszenie dotyczy czytanego albo ostatnio odslonietego zdania; otwarty dymek wskazuje slowo
  const sentence = bubble?.sentence ?? playing ?? revealed - 1
  const word = typeof bubble?.index === 'number' ? bubble.key : undefined
  const report = story && (
    <ReportButton where={{
      place: `Opowieść · ${story.title}`,
      number: sentence + 1,
      question: word ? `${word} (${story.glossary[word]?.t ?? 'brak tłumaczenia'})` : story.sentences[sentence].text,
      task: { ...story.sentences[sentence], ...(word && { word, wordAudio: story.glossary[word]?.audio }) },
    }} />
  )
  const topbar = <PageBar title={story?.title ?? title ?? 'Opowieść'} onBack={exit} end={report} />
  const footer = story && (
    <>
      {readingAll
        ? <button className="btn" onClick={stopReading}>■ Zatrzymaj</button>
        : <button className="btn" onClick={readAll}>▶ Przeczytaj całość</button>}
      {revealed < story.sentences.length
        ? <button className="btn primary" onClick={next}>Dalej</button>
        : <button className="btn primary" onClick={finish}>Ukończ</button>}
    </>
  )

  return (
    <>
      <AppShell variant="session" topbar={topbar} footer={footer}>
        {error && <p className="error-text">{error}</p>}
        {!story && !error && <p className="empty">Ładowanie...</p>}
        {story && (
          <div className="story">
            <p className="hint">Dotknij słowa, żeby zobaczyć tłumaczenie. „Dalej” odsłania i czyta następne zdanie.</p>
            <p className="story-text">{story.sentences.slice(0, revealed).map(renderSentence)}</p>
          </div>
        )}
      </AppShell>
      {verb && (
        <div className="verb-layer">
          <VerbView courseId={courseId} verbId={verb.id} word={verb.word} onBack={() => navigate(-1)} />
        </div>
      )}
    </>
  )
}
