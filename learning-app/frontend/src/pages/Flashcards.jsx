import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useDeckSession } from '../hooks/useDeckSession'
import { useBack } from '../hooks/useBack'
import { useCourse } from '../state/courses'
import { effectsOn, loadSettings } from '../state/settings'
import { playAudio, stopAudio } from '../utils/audio'
import { langName } from '../utils/langs'
import AppShell from '../components/layout/AppShell'
import SessionBar from '../components/layout/SessionBar'
import Sheet from '../components/layout/Sheet'
import SwipeCard, { boxLabel } from '../components/flashcards/SwipeCard'
import ReportButton from '../components/report/ReportButton'
import BoxButtons from '../components/flashcards/BoxButtons'

function Summary({ session, box, courseId, deckId, title, onExit, onAuto }) {
  const { tally } = session
  const nothing = tally.known + tally.unknown + tally.excluded === 0
  let heading = box ? `Kontener ${box} przerobiony` : 'Przebieg ukończony'
  if (nothing) heading = box ? `Kontener ${box} jest pusty` : 'Brak kart do nauki'
  return (
    <div className="fc-summary">
      <div className="complete-icon" aria-hidden="true">{nothing ? '📭' : '🎉'}</div>
      <h2>{heading}</h2>
      {!nothing && (
        <p className="fc-tally">
          Znam: <strong>{tally.known}</strong> · Nie znam: <strong>{tally.unknown}</strong>
          {tally.excluded > 0 && <> · Wyrzucone: <strong>{tally.excluded}</strong></>}
        </p>
      )}
      {!box && !nothing && <p className="hint">Następny przebieg dopełni kontener 1 nowymi słowami.</p>}
      <div className="fc-summary-actions">
        {!box && !nothing && <button className="btn primary" onClick={session.restart}>Następny przebieg</button>}
        {box && <button className="btn primary" onClick={onAuto}>Wróć do przebiegu</button>}
        {box && !nothing && <button className="btn" onClick={session.restart}>Jeszcze raz kontener {box}</button>}
        <button className="btn" onClick={onExit}>Zakończ</button>
      </div>
      <Link className="fc-link" to={`/c/${courseId}/decks/${deckId}/excluded`} state={{ title }}>Wyrzucone karty</Link>
    </div>
  )
}

export default function Flashcards() {
  const { courseId, deckId } = useParams()
  const [params, setParams] = useSearchParams()
  const box = [1, 2, 3, 4].includes(Number(params.get('box'))) ? Number(params.get('box')) : null
  const { course } = useCourse(courseId)
  const deck = course?.decks.find((d) => d.id === deckId)
  const title = useLocation().state?.title || deck?.title || 'Fiszki'
  const session = useDeckSession(courseId, deckId, box)
  const { current, next } = session
  const { keepFlippedSide, autoplayAudio: autoplay } = loadSettings()
  const autoplayAudio = autoplay && effectsOn()
  const [side, setSide] = useState('front')
  const [confirmExclude, setConfirmExclude] = useState(false)
  const [reporting, setReporting] = useState(false)
  const cardRef = useRef(null)
  const exit = useBack(`/c/${courseId}/decks?mode=cards`)
  const labels = course ? { front: langName(course.sourceLang), back: langName(course.lang) } : null

  // Zmiana trybu nie dodaje wpisu w historii - "wstecz" wraca tam, skad przyszedl uzytkownik
  const chooseBox = (b) => setParams(b ? { box: String(b) } : {}, { replace: true, state: { title } })

  // Reset strony w tym samym zdarzeniu co zmiana karty - inaczej nowa karta mignelaby tylem
  function answer(known) {
    if (!keepFlippedSide) setSide('front')
    session.answer(known)
  }

  function exclude() {
    setConfirmExclude(false)
    if (!keepFlippedSide) setSide('front')
    session.exclude()
  }

  // Autoodtwarzanie nagrania jezyka nauki (tyl karty); zmiana karty zatrzymuje poprzednie
  useEffect(() => {
    if (autoplayAudio && side === 'back' && current?.audioBack) playAudio(current.audioBack)
    else stopAudio()
  }, [current?.cardId, session.turn, side, autoplayAudio])

  useEffect(() => stopAudio, [])

  useEffect(() => {
    function onKey(e) {
      if (!current || confirmExclude || reporting) return
      if (e.key === 'ArrowRight') cardRef.current?.fly(true)
      else if (e.key === 'ArrowLeft') cardRef.current?.fly(false)
      else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        setSide((s) => (s === 'front' ? 'back' : 'front'))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, confirmExclude, reporting])

  const counter = current ? `zostało ${session.remaining}` : null
  const topbar = <SessionBar title={title} onClose={exit} right={counter} />

  return (
    <AppShell variant="session" topbar={topbar}>
      <BoxButtons
        boxes={session.stats?.boxes}
        active={box ?? current?.box}
        inRound={box ? [] : session.round?.boxes ?? []}
        onSelect={(b) => chooseBox(b === box ? null : b)}
      />
      {box && current && (
        <button className="fc-mode" onClick={() => chooseBox(null)}>
          Kontener {box} od początku · <span>wróć do przebiegu</span>
        </button>
      )}
      <div className="session-row">
        <div className="session-progress"><span style={{ width: `${session.percent}%` }} /></div>
        {current && (
          <ReportButton onOpenChange={setReporting}
            where={{ place: `Fiszki · ${title}`, question: `${current.front} = ${current.back}`, task: current }} />
        )}
      </div>
      {session.error && <p className="error-text">{session.error}</p>}
      {session.loading && <p className="empty">Ładowanie fiszek...</p>}
      {session.finished && (
        <Summary session={session} box={box} courseId={courseId} deckId={deckId} title={title}
          onExit={exit} onAuto={() => chooseBox(null)} />
      )}
      {current && (
        <div className="fc-session">
          <div className="fc-stage">
            {next && (
              <div className="fc-card behind" aria-hidden="true">
                <span className="fc-badge">{boxLabel(next.box)}</span>
              </div>
            )}
            <SwipeCard
              key={`${current.cardId}-${session.turn}`}
              ref={cardRef}
              card={current}
              side={side}
              labels={labels}
              onFlip={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
              onAnswer={answer}
              onPlay={playAudio}
            />
          </div>
          <div className="fc-answers">
            <button className="fc-btn no" onClick={() => cardRef.current?.fly(false)}>← Nie znam</button>
            <button className="fc-btn yes" onClick={() => cardRef.current?.fly(true)}>Znam →</button>
          </div>
          <button className="fc-exclude" onClick={() => setConfirmExclude(true)}>Wyrzuć z nauki…</button>
        </div>
      )}
      <Sheet open={confirmExclude && Boolean(current)} onClose={() => setConfirmExclude(false)} title="Wyrzucić kartę z nauki?">
        <p className="sheet-text">
          „<strong>{current?.front}</strong>” przestanie pojawiać się w nauce. Znajdziesz ją w kontenerze
          Wyrzucone i możesz ją przywrócić do kontenera 1.
        </p>
        <div className="sheet-actions">
          <button className="btn" onClick={() => setConfirmExclude(false)}>Anuluj</button>
          <button className="btn danger-solid" onClick={exclude}>Wyrzuć</button>
        </div>
      </Sheet>
    </AppShell>
  )
}
