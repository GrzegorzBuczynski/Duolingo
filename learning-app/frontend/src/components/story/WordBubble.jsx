import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sendReport } from '../../api/feedbackApi'
import { BugIcon } from '../layout/icons'
import { reportContext } from '../report/place'

/** Otwarty dymek (dowolny opis, np. { index, key }); klik poza dymkiem go zwija - dymek i slowa zatrzymuja propagacje. */
export function useBubble() {
  const [bubble, setBubble] = useState(null)
  useEffect(() => {
    if (!bubble) return undefined
    const close = () => setBubble(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [bubble])
  return [bubble, setBubble]
}

/**
 * Dymek pod slowem albo przyciskiem (rodzic: .story-word-wrap), wysrodkowany, ale przesuniety tak, zeby miescil sie
 * w obszarze tekstu (najblizszy .story). Mierzone po wyrenderowaniu i po kazdej zmianie rozmiaru (robak zamienia tresc).
 */
export function Bubble({ children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    const place = () => {
      el.style.transform = 'translateX(-50%)'
      const box = el.closest('.story').getBoundingClientRect()
      const r = el.getBoundingClientRect()
      const shift = r.left < box.left ? box.left - r.left : Math.min(0, box.right - r.right)
      el.style.transform = `translateX(calc(-50% + ${shift}px))`
      el.scrollIntoView({ block: 'nearest' }) // przy dolnej krawedzi dymek nie chowa sie pod przyciskami
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <span ref={ref} className="word-bubble" role="dialog" onClick={(e) => e.stopPropagation()}>{children}</span>
  )
}

const ASK = 'Zgłosić złą wymowę?'

/** Zgloszenie zlej wymowy slowa, na dwa klikniecia: robak zamienia tresc dymka w pytanie, dopiero "Zgłoś" wysyla. */
function ReportWord({ text, onSend, onCancel }) {
  const [message, setMessage] = useState(ASK)
  const send = () => {
    setMessage('Wysyłam...')
    onSend().then(() => setMessage('Zgłoszone. Dziękujemy!'))
      .catch((e) => setMessage(e.response?.data?.message || 'Nie udało się wysłać.'))
  }
  return (
    <>
      <span className="word-bubble-text" role="status">{message}</span>
      {message === ASK && (
        <>
          <button className="word-bubble-verb" aria-label={`Zgłoś wymowę ${text}`} onClick={send}>Zgłoś</button>
          <button className="word-bubble-verb" onClick={onCancel}>Nie</button>
        </>
      )}
    </>
  )
}

function WordActions({ token, gloss, place, onPlay, onConjugate }) {
  const [reporting, setReporting] = useState(false)
  if (reporting) {
    const where = { place, question: `${token.key} (${gloss?.t ?? 'brak tłumaczenia'})`, task: { word: token.key, wordAudio: gloss?.audio } }
    return (
      <ReportWord text={token.raw} onCancel={() => setReporting(false)}
        onSend={() => sendReport('audio', '', reportContext(where), gloss?.audio ?? `słowo:${token.key}`)} />
    )
  }
  return (
    <>
      <span className="word-bubble-text">{gloss?.t ?? '—'}</span>
      <button className="word-bubble-play" aria-label={`Odtwórz ${token.raw}`} onClick={onPlay}>🔊</button>
      {onConjugate && <button className="word-bubble-verb" onClick={onConjugate}>Odmiana</button>}
      <button className="word-bubble-report" aria-label={`Zła wymowa ${token.raw}`} title="Zła wymowa"
        onClick={() => setReporting(true)}><BugIcon /></button>
    </>
  )
}

/**
 * Slowo tekstu z dymkiem: tlumaczenie, glosnik, robak (zla wymowa) i - gdy podano onConjugate - odmiana czasownika.
 * place - nazwa ekranu do zgloszenia, np. "Opowieść · Dom".
 */
export function StoryWord({ token, gloss, open, place, onOpen, onPlay, onConjugate }) {
  if (!token.key) return token.raw
  return (
    <span className="story-word-wrap">
      <button className={`story-word ${open ? 'open' : ''}`}
        onClick={(e) => {
          e.stopPropagation()
          onOpen()
        }}>{token.raw}</button>
      {open && (
        <Bubble>
          <WordActions token={token} gloss={gloss} place={place} onPlay={onPlay} onConjugate={onConjugate} />
        </Bubble>
      )}
    </span>
  )
}
