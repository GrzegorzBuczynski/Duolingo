import { useEffect, useRef, useState } from 'react'
import { useBack } from '../hooks/useBack'
import { resetCourseProgress } from '../api/progressApi'
import { applyImport, exportToFile } from '../state/progressFile'
import { lastCourseId, useCourses, useLessonProgress } from '../state/courses'
import { CAPACITY_MAX, CAPACITY_MIN, QUESTION_TYPES, SOUND_MODES, clampCapacity, loadSettings, updateSettings } from '../state/settings'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'
import Sheet from '../components/layout/Sheet'

function Toggle({ id, label, hint, checked, onChange }) {
  return (
    <label className="setting" htmlFor={id}>
      <span>{label}{hint && <small>{hint}</small>}</span>
      <input id={id} type="checkbox" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

/**
 * Liczba z przyciskami - / + (skok do najblizszej wielokrotnosci 5) i polem do wpisania dowolnej wartosci.
 * Wpis zatwierdzany po wyjsciu z pola lub Enter; wartosc spoza zakresu jest przycinana.
 */
function NumberStepper({ id, value, min, max, onChange }) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])

  function commit() {
    const n = parseInt(draft, 10)
    if (Number.isNaN(n)) setDraft(String(value))
    else {
      const clamped = Math.min(max, Math.max(min, n))
      setDraft(String(clamped))
      if (clamped !== value) onChange(clamped)
    }
  }

  const down = Math.max(min, Math.ceil(value / 5) * 5 - 5)
  const up = Math.min(max, Math.floor(value / 5) * 5 + 5)

  return (
    <span className="stepper">
      <button type="button" aria-label="Mniej" disabled={value <= min} onClick={() => onChange(down)}>−</button>
      <input
        id={id}
        inputMode="numeric"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <button type="button" aria-label="Więcej" disabled={value >= max} onClick={() => onChange(up)}>+</button>
    </span>
  )
}

export default function Settings() {
  const back = useBack('/profile')
  const [settings, setSettings] = useState(loadSettings)
  const { progress, reload } = useLessonProgress()
  const [message, setMessage] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const { courses } = useCourses()
  // Reset dotyczy kursu wybranego na Nauce/Sciezce (wybor kursu tylko tam)
  const course = courses?.find((c) => c.id === lastCourseId()) ?? courses?.[0]
  const importRef = useRef(null)

  const patch = (change) => setSettings(updateSettings(change))

  function toggleType(type, on) {
    patch({ types: on ? [...settings.types, type] : settings.types.filter((t) => t !== type) })
  }

  async function handleImport(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    try {
      await applyImport(JSON.parse(await file.text()))
      setSettings(loadSettings())
      reload()
      setMessage('Wczytano postęp i ustawienia z pliku.')
    } catch (e) {
      setMessage('Nie udało się wczytać pliku. Wybierz plik JSON zapisany przez Eksport.')
    }
  }

  async function handleReset() {
    setConfirmReset(false)
    try {
      await resetCourseProgress(course.id)
      reload()
      setMessage(`Postęp kursu „${course.name}” wyzerowany.`)
    } catch (e) {
      setMessage('Nie udało się wyzerować postępu.')
    }
  }

  return (
    <AppShell topbar={<PageBar title="Ustawienia" onBack={back} />}>
      <div className="stack">
        <section className="settings-group">
          <h2>Ścieżka: typy zadań</h2>
          {QUESTION_TYPES.map((q) => (
            <Toggle key={q.type} id={`type-${q.type}`} label={q.label}
              checked={settings.types.includes(q.type)} onChange={(on) => toggleType(q.type, on)} />
          ))}
        </section>

        <section className="settings-group">
          <h2>Dźwięki</h2>
          {SOUND_MODES.map((m) => (
            <label key={m.value} className="setting" htmlFor={`sounds-${m.value}`}>
              <span>{m.label}{m.hint && <small>{m.hint}</small>}</span>
              <input id={`sounds-${m.value}`} type="radio" name="sounds" className="radio"
                checked={settings.sounds === m.value} onChange={() => patch({ sounds: m.value })} />
            </label>
          ))}
          <p className="hint">Przyciski odtwarzania (🔊, ▶) działają zawsze.</p>
        </section>

        <section className="settings-group">
          <h2>Fiszki</h2>
          <div className="setting">
            <label htmlFor="capacity">
              Maksimum kontenera 1
              <small>tyle kart ma kontener 1 po dopełnieniu nowymi słowami na starcie przebiegu</small>
            </label>
            <NumberStepper id="capacity" value={clampCapacity(settings.firstBoxCapacity)}
              min={CAPACITY_MIN} max={CAPACITY_MAX} onChange={(n) => patch({ firstBoxCapacity: n })} />
          </div>
          <Toggle id="keep-side" label="Następna karta pokazuje stronę, którą oglądałeś"
            checked={settings.keepFlippedSide} onChange={(on) => patch({ keepFlippedSide: on })} />
          <Toggle id="autoplay" label="Odtwarzaj nagranie po odwróceniu karty"
            hint={settings.sounds !== 'none' ? null : 'teraz bez dźwięku — patrz Dźwięki'}
            checked={settings.autoplayAudio} onChange={(on) => patch({ autoplayAudio: on })} />
        </section>

        <section className="settings-group">
          <h2>Dane</h2>
          <div className="settings-actions">
            <button className="btn" disabled={!progress} onClick={() => exportToFile(progress, settings)}>Eksport</button>
            <button className="btn" onClick={() => importRef.current?.click()}>Import</button>
            <button className="btn danger" disabled={!course} onClick={() => setConfirmReset(true)}>
              Reset postępu kursu{course ? ` „${course.name}”` : ''}
            </button>
          </div>
          <input ref={importRef} type="file" accept="application/json" hidden onChange={handleImport} />
          {message && <p className="hint">{message}</p>}
        </section>
      </div>

      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title={`Wyzerować postęp kursu „${course?.name ?? ''}”?`}>
        <p className="sheet-text">
          W tym kursie znikną: ukończone lekcje i opowieści, kontenery fiszek i par, kontenery wpisywania
          i karty wyrzucone z nauki. Inne kursy zostają bez zmian. Tego nie da się cofnąć.
        </p>
        <div className="sheet-actions">
          <button className="btn" onClick={() => setConfirmReset(false)}>Anuluj</button>
          <button className="btn danger-solid" onClick={handleReset}>Wyzeruj</button>
        </div>
      </Sheet>
    </AppShell>
  )
}
