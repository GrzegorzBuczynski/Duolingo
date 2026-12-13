import { useEffect, useState } from 'react'
import { useBack } from '../hooks/useBack'
import { generateInvites, getInviteSettings, getInvites, revokeInvite, setInviteRequired } from '../api/invitesApi'
import AppShell from '../components/layout/AppShell'
import { PageBar } from '../components/layout/SessionBar'
import Sheet from '../components/layout/Sheet'

const STATUS = {
  active: 'aktywny',
  used: 'wykorzystany',
  expired: 'wygasł',
  revoked: 'unieważniony',
}

const date = (iso) => (iso ? new Date(iso).toLocaleDateString('pl-PL') : '')
const errorText = (e, fallback) => e.response?.data?.message || fallback

/**
 * Kody zaproszen (tylko wlasciciel): przelacznik "rejestracja tylko z kodem", generator jednorazowych kodow
 * (jawne kody widac tylko zaraz po wygenerowaniu), lista kodow z unieważnianiem aktywnych.
 */
export default function InvitesPage() {
  const back = useBack('/profile')
  const [required, setRequired] = useState(null)
  const [invites, setInvites] = useState(null)
  const [count, setCount] = useState(1)
  const [days, setDays] = useState(14)
  const [note, setNote] = useState('')
  const [fresh, setFresh] = useState([])
  const [copied, setCopied] = useState('')
  const [revoking, setRevoking] = useState(null)
  const [message, setMessage] = useState('')

  function reload() {
    getInvites().then(setInvites).catch((e) => setMessage(errorText(e, 'Nie udało się pobrać kodów.')))
  }

  useEffect(() => {
    getInviteSettings().then((s) => setRequired(s.inviteRequired)).catch(() => {})
    reload()
  }, [])

  async function toggle(on) {
    try {
      setRequired((await setInviteRequired(on)).inviteRequired)
    } catch (e) {
      setMessage(errorText(e, 'Nie udało się zapisać ustawienia.'))
    }
  }

  async function generate(e) {
    e.preventDefault()
    setMessage('')
    try {
      setFresh(await generateInvites(Number(count), days ? Number(days) : null, note))
      setNote('')
      reload()
    } catch (err) {
      setMessage(errorText(err, 'Nie udało się wygenerować kodów.'))
    }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(text)
    } catch (e) {
      setMessage('Nie udało się skopiować — zaznacz kod i skopiuj ręcznie.')
    }
  }

  async function revoke() {
    const invite = revoking
    setRevoking(null)
    try {
      await revokeInvite(invite.id)
      reload()
    } catch (e) {
      setMessage(errorText(e, 'Nie udało się unieważnić kodu.'))
    }
  }

  return (
    <AppShell topbar={<PageBar title="Kody zaproszeń" onBack={back} />}>
      <div className="stack">
        <section className="settings-group">
          <h2>Rejestracja</h2>
          <label className="setting" htmlFor="invite-required">
            <span>
              Nowe konta tylko z kodem zaproszenia
              <small>{required ? 'Bez ważnego kodu nie da się założyć konta.' : 'Teraz każdy może założyć konto bez kodu.'}</small>
            </span>
            <input id="invite-required" type="checkbox" className="switch" disabled={required === null}
              checked={Boolean(required)} onChange={(e) => toggle(e.target.checked)} />
          </label>
        </section>

        <section className="settings-group">
          <h2>Nowe kody</h2>
          <form className="invite-form" onSubmit={generate}>
            <label>
              <span>Ile</span>
              <input className="text-input" type="number" min="1" max="50" value={count} required
                onChange={(e) => setCount(e.target.value)} />
            </label>
            <label>
              <span>Ważne (dni)</span>
              <input className="text-input" type="number" min="1" max="365" value={days} placeholder="bez terminu"
                onChange={(e) => setDays(e.target.value)} />
            </label>
            <label className="invite-note">
              <span>Dla kogo (opcjonalnie)</span>
              <input className="text-input" maxLength={100} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <button className="btn primary" type="submit">Wygeneruj</button>
          </form>
          {fresh.length > 0 && (
            <div className="invite-fresh">
              <p className="hint">Zapisz kody teraz — później widać tylko ich początek. Każdy działa raz.</p>
              {fresh.map((code) => (
                <div key={code} className="invite-code">
                  <code>{code}</code>
                  <button className="btn small" onClick={() => copy(code)}>{copied === code ? 'Skopiowano' : 'Kopiuj'}</button>
                </div>
              ))}
              {fresh.length > 1 && (
                <button className="btn small" onClick={() => copy(fresh.join('\n'))}>Kopiuj wszystkie</button>
              )}
            </div>
          )}
        </section>

        {message && <p className="error-text" role="alert">{message}</p>}

        <section className="settings-group">
          <h2>Wygenerowane</h2>
          {!invites && <p className="hint">Ładowanie...</p>}
          {invites?.length === 0 && <p className="hint">Jeszcze nie ma kodów.</p>}
          {invites?.map((inv) => (
            <div key={inv.id} className={`setting invite-row ${inv.status}`}>
              <span>
                <code>{inv.hint}-…</code> {inv.note && <strong>{inv.note}</strong>}
                <small>
                  {STATUS[inv.status]}
                  {inv.status === 'used' && ` przez ${inv.usedBy ?? '(usunięte konto)'}, ${date(inv.usedAt)}`}
                  {inv.status === 'active' && (inv.expiresAt ? ` do ${date(inv.expiresAt)}` : ', bez terminu')}
                  {` · utworzony ${date(inv.createdAt)}`}
                </small>
              </span>
              {inv.status === 'active' && (
                <button className="btn small danger" onClick={() => setRevoking(inv)}>Unieważnij</button>
              )}
            </div>
          ))}
        </section>
      </div>

      <Sheet open={revoking !== null} onClose={() => setRevoking(null)} title="Unieważnić kod?">
        <p className="sheet-text">Kod {revoking?.hint}-… przestanie działać. Tego nie da się cofnąć.</p>
        <div className="sheet-actions">
          <button className="btn" onClick={() => setRevoking(null)}>Anuluj</button>
          <button className="btn danger-solid" onClick={revoke}>Unieważnij</button>
        </div>
      </Sheet>
    </AppShell>
  )
}
