import { useEffect, useState } from 'react'
import { getStreak } from '../../api/progressApi'
import { plural } from '../../utils/plural'

const DAYS = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd']
const STATES = {
  DONE: { mark: '✓', label: 'nauka zrobiona' },
  FROZEN: { mark: '❄️', label: 'dzień uratowany zamrożeniem' },
  MISSED: { mark: '', label: 'bez nauki' },
  TODAY: { mark: '', label: 'dziś, jeszcze bez nauki' },
  FUTURE: { mark: '', label: 'jeszcze przed tobą' },
}

function headline({ streak, week }) {
  if (!streak) return 'Zacznij dziś nowe pasmo nauki'
  const waiting = week.some((d) => d.state === 'TODAY')
  return `${plural(streak, 'dzień', 'dni', 'dni')} nauki z rzędu${waiting ? ' — poucz się dziś, żeby je przedłużyć' : ''}`
}

/** Pasmo nauki (wszystkie kursy razem): dni z rzedu, biezacy tydzien i zamrozenia. */
export default function StreakCard() {
  const [data, setData] = useState(null)

  useEffect(() => {
    getStreak().then(setData).catch(() => {})
  }, [])

  if (!data) return null
  return (
    <section className="stat-card streak">
      <h2><span aria-hidden="true">🔥</span> {headline(data)}</h2>
      <ul className="streak-week">
        {data.week.map((d, i) => (
          <li key={d.date} className={`streak-day ${d.state.toLowerCase()}`}>
            <span>{DAYS[i]}</span>
            <span className="streak-dot" role="img" aria-label={STATES[d.state].label}>{STATES[d.state].mark}</span>
          </li>
        ))}
      </ul>
      <p className="streak-freezes">
        <span aria-hidden="true">❄️</span> Zamrożenia: <strong>{data.freezes}</strong> z {data.maxFreezes}.
        {data.nextFreezeIn != null && ` Kolejne za ${plural(data.nextFreezeIn, 'dzień', 'dni', 'dni')} nauki.`}
      </p>
      <p className="hint">
        Dzień zalicza ukończona lekcja, opowieść, słuchanie albo {data.minCards} odpowiedzi na fiszkach.
        Gdy opuścisz dzień, zamrożenie samo uratuje pasmo.
      </p>
    </section>
  )
}
