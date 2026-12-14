import { useEffect, useRef, useState } from 'react'
import { getVerb } from '../../api/contentApi'
import { effectsOn } from '../../state/settings'
import { speak, stopSpeech } from '../../utils/speech'
import AppShell from '../layout/AppShell'
import { PageBar } from '../layout/SessionBar'
import ReportButton from '../report/ReportButton'
import { StoryWord, useBubble } from '../story/WordBubble'
import { tokens } from '../story/words'
import { rowHasWord, shortGenders, startTense } from './verbForms'

/** Zdanie z przykladem: slowa z dymkami (jak w opowiesci), odtwarzanie i tlumaczenie pod spodem. */
function Example({ sentence, glossary, place, play }) {
  const [bubble, setBubble] = useBubble()
  return (
    <div className="story">
      <p className="story-text">
        {tokens(sentence.text).map((t, i) => (
          <span key={i}>
            <StoryWord token={t} gloss={glossary[t.key]} place={place} open={bubble === i + 1}
              onOpen={() => {
                setBubble(i + 1)
                if (effectsOn()) play(t.key, glossary[t.key]?.audio)
              }}
              onPlay={() => play(t.key, glossary[t.key]?.audio)} />{' '}
          </span>
        ))}
        <button className="story-btn play" aria-label="Odtwórz zdanie"
          onClick={() => play(sentence.text, sentence.audio)}>▶</button>
      </p>
      <p className="verb-translation">{sentence.translation}</p>
    </div>
  )
}

/**
 * Ramka z przykladami: jedno zdanie na strone, zeby odmiana nad nia zostala widoczna. Wszystkie strony leza w tej samej
 * komorce siatki (niewidoczne poza biezaca), wiec ramka ma stala wysokosc i przyciski nie skacza.
 */
function Examples({ sentences, ...rest }) {
  const [page, setPage] = useState(0)
  const turn = (step) => {
    stopSpeech()
    setPage(page + step)
  }
  return (
    <section className="verb-examples" aria-label="Przykłady">
      <div className="verb-pages">
        {sentences.map((s, i) => (
          <div key={s.text} className={i === page ? '' : 'off'}><Example sentence={s} {...rest} /></div>
        ))}
      </div>
      {sentences.length > 1 && (
        <div className="verb-pager">
          <button aria-label="Poprzedni przykład" disabled={page === 0} onClick={() => turn(-1)}>‹</button>
          <small aria-live="polite">{page + 1} z {sentences.length}</small>
          <button aria-label="Następny przykład" disabled={page === sentences.length - 1} onClick={() => turn(1)}>›</button>
        </div>
      )}
    </section>
  )
}

/**
 * Odmiana czasownika w jednym czasie: osoby z odpowiednikiem w jezyku zrodlowym i ramka z przykladami. Strzalki przy dolnej
 * krawedzi: w lewo czasy przeszle, w prawo przyszle i tryby. Uzywany jako strona (VerbPage) i warstwa nad
 * opowiescia (StoryReader); word - slowo z opowiesci: start w czasie, do ktorego pasuje, z zaznaczona forma.
 */
export default function VerbView({ courseId, verbId, word, onBack }) {
  const [verb, setVerb] = useState(null)
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  const top = useRef(null)

  useEffect(() => {
    let alive = true
    setVerb(null)
    setError('')
    getVerb(courseId, verbId)
      .then((v) => {
        if (!alive) return
        setIndex(startTense(v.tenses, word))
        setVerb(v)
      })
      .catch(() => alive && setError('Nie udało się pobrać odmiany.'))
    return () => {
      alive = false
      stopSpeech()
    }
  }, [courseId, verbId, word])

  const tense = verb?.tenses[index]
  const play = (text, url) => speak({ url, text, lang: verb.lang })

  function go(step) {
    stopSpeech()
    setIndex(index + step)
    top.current?.scrollIntoView({ block: 'end' })
  }

  const report = tense && (
    <ReportButton where={{
      place: `Czasownik · ${verb.text}`,
      question: tense.name,
      task: { verb: verb.id, slot: tense.slot, examples: tense.examples.map((s) => s.text), rows: tense.rows.map((r) => `${r.pronoun} ${r.form} = ${r.source}`) },
    }} />
  )
  const arrow = (step) => {
    const target = verb.tenses[index + step]
    return (
      <button className="btn verb-arrow" disabled={!target} onClick={() => go(step)}
        aria-label={target ? target.name : step < 0 ? 'Nie ma wcześniejszego czasu' : 'Nie ma dalszego czasu'}>
        {step < 0 && <span aria-hidden="true">←</span>}
        <small>{target?.name}</small>
        {step > 0 && <span aria-hidden="true">→</span>}
      </button>
    )
  }

  return (
    <AppShell variant="session" footer={tense && <>{arrow(-1)}{arrow(1)}</>}
      topbar={<PageBar title={verb?.text ?? 'Czasownik'} right={verb?.translation} onBack={onBack} end={report} />}>
      {error && <p className="error-text">{error}</p>}
      {!verb && !error && <p className="empty">Ładowanie...</p>}
      {tense && (
        <div className="verb">
          <div className="verb-tense" ref={top} aria-live="polite">
            <h2>{tense.name}</h2>
            <small>{tense.label}</small>
          </div>
          <div className="verb-rows">
            {tense.rows.map((row, i) => ( // klucz z numeru: "you play" jest dwa razy (ty, wy)
              <button key={i} className={`verb-row ${rowHasWord(row, word) ? 'hit' : ''}`}
                onClick={() => play(row.form.replace(/\([^)]*\)/g, ''), row.audio)}>
                <span><span className="verb-pronoun">{row.pronoun}{row.pronoun.endsWith("'") ? '' : ' '}</span><strong>{row.form}</strong></span>
                <span className="verb-source">{shortGenders(row.source)}</span>
              </button>
            ))}
          </div>
          {tense.examples.length > 0 && <Examples key={tense.slot} sentences={tense.examples} glossary={verb.glossary}
            place={`Czasownik · ${verb.text}`} play={play} />}
        </div>
      )}
    </AppShell>
  )
}
