import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { getStory } from '../api/contentApi'
import { saveProgress } from '../api/progressApi'
import { useBack } from '../hooks/useBack'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'
import ReportButton from '../components/report/ReportButton'
import { tokens } from '../components/story/words'
import { effectsOn } from '../state/settings'
import { speak, stopSpeech } from '../utils/speech'

const TRANSLATION = 'translation' // "indeks slowa" dymka z tlumaczeniem calego zdania

function TranslateIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2"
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
 */
export default function StoryReader() {
  const { courseId, storyId } = useParams()
  const title = useLocation().state?.title
  const exit = useBack(`/c/${courseId}/stories`)
  const [story, setStory] = useState(null)
  const [error, setError] = useState('')
  const [revealed, setRevealed] = useState(1) // ile zdan widac
  const [bubble, setBubble] = useState(null) // { sentence, index, key } - index slowa albo TRANSLATION
  const [playing, setPlaying] = useState(null) // indeks odtwarzanego zdania
  const [readingAll, setReadingAll] = useState(false)
  const run = useRef(0) // kazde nowe odtwarzanie uniewaznia poprzednie (takze czytanie calosci)
  const bubbleRef = useRef(null)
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

  // Dymek wysrodkowany pod slowem, ale przesuniety tak, zeby miescil sie w obszarze opowiesci
  // (mierzone po wyrenderowaniu - dziala przy kazdej szerokosci okna i kolumny aplikacji)
  useLayoutEffect(() => {
    const el = bubbleRef.current
    if (!el) return
    const box = el.closest('.story').getBoundingClientRect()
    el.style.transform = 'translateX(-50%)'
    const r = el.getBoundingClientRect()
    const shift = r.left < box.left ? box.left - r.left : r.right > box.right ? box.right - r.right : 0
    el.style.transform = `translateX(calc(-50% + ${shift}px))`
    el.scrollIntoView({ block: 'nearest' }) // przy dolnej krawedzi dymek nie chowa sie pod przyciskami
  }, [bubble])

  // Czytane zdanie zawsze na ekranie
  useEffect(() => {
    playingRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [playing, revealed])

  // Klik poza dymkiem zwija go (dymek i slowa zatrzymuja propagacje)
  useEffect(() => {
    if (!bubble) return undefined
    const close = () => setBubble(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [bubble])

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
  function openWord(e, key, sentence, index) {
    e.stopPropagation()
    setBubble({ key, sentence, index })
    if (effectsOn()) playWord(key)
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
    if (!t.key) return t.raw
    const open = bubble?.sentence === sentence && bubble.index === index
    return (
      <span className="story-word-wrap">
        <button className={`story-word ${open ? 'open' : ''}`}
          onClick={(e) => openWord(e, t.key, sentence, index)}>{t.raw}</button>
        {open && (
          <span ref={bubbleRef} className="word-bubble" role="dialog" onClick={(e) => e.stopPropagation()}>
            <span className="word-bubble-text">{story.glossary[t.key]?.t ?? '—'}</span>
            <button className="word-bubble-play" aria-label={`Odtwórz ${t.raw}`} onClick={() => playWord(t.key)}>🔊</button>
          </span>
        )}
      </span>
    )
  }

  function renderSentence(s, i) {
    const words = tokens(s.text)
    const last = words.length - 1
    const open = bubble?.sentence === i && bubble.index === TRANSLATION
    return (
      <span key={i}>
        <span ref={playing === i ? playingRef : null} className={`story-sentence ${playing === i ? 'playing' : ''}`}>
          {words.slice(0, last).map((t, j) => <span key={j}>{renderWord(t, i, j)} </span>)}
          <span className="story-end">
            {renderWord(words[last], i, last)}
            <button className="story-btn play" aria-label={`Odtwórz zdanie ${i + 1}`} onClick={() => playSentence(i)}>▶</button>
            <span className="story-word-wrap">
              <button className={`story-btn ${open ? 'open' : ''}`} aria-label={`Tłumaczenie zdania ${i + 1}`}
                aria-expanded={open} onClick={(e) => toggleTranslation(e, i)}><TranslateIcon /></button>
              {open && (
                <span ref={bubbleRef} className="word-bubble sentence" role="dialog" onClick={(e) => e.stopPropagation()}>
                  <span className="word-bubble-text">{s.translation}</span>
                </span>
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
  )
}
