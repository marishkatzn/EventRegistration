import { useRef, useState, type FormEvent } from 'react'
import { Field, Notice } from '../../components/UI'
import { useSearchParams } from 'react-router'
import { useApi } from '../../hooks/useApi'
import { EventPicker } from '../../components/EventPicker'
import { errorMessage, post } from '../../services/api'
import type { CheckIn } from '../../types/models'
import { date, time } from '../../utils/dates'

import { useStaffSession } from '../auth/Auth'
import { CameraScanner } from './CameraScanner'

const tones = { CHECKED_IN: 'success', ALREADY_CHECKED_IN: 'warning', INVALID_TICKET: 'error', UNAVAILABLE: 'warning', WAITLISTED: 'error', CANCELLED: 'error' }
type RecentCheckIn = { code: string; name: string; at?: string }

export function CheckInPage() {
  const [params] = useSearchParams()
  const { role, username, displayName } = useStaffSession()
  const organizer = role === 'ORGANIZER'
  const submitting = useRef(false)
  const [id, setId] = useState(params.get('event') ?? '')
  const [revision, setRevision] = useState(0)
  const counts = useApi<{ checkedIn: number; registered: number }>(id ? '/staff/events/' + id + '/check-in/count' : '', revision)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<CheckIn>()
  const [lastCode, setLastCode] = useState('')
  const [notice, setNotice] = useState('')
  const [recent, setRecent] = useState<RecentCheckIn[]>([])

  async function undo() {
    if (submitting.current || !window.confirm("Undo this attendee's check-in?")) return
    submitting.current = true
    setBusy(true); setError(''); setNotice('')
    try {
      await post('/staff/events/' + id + '/attendees/' + encodeURIComponent(lastCode) + '/undo-check-in')
      setRecent(entries => entries.filter(entry => entry.code !== lastCode.toUpperCase()))
      setResult(undefined)
      setNotice('Check-in undone')
      setRevision(value => value + 1)
    } catch (failure) { setError(errorMessage(failure)) }
    finally { submitting.current = false; setBusy(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void checkIn(code.trim())
  }
  async function checkIn(ticketCode: string) {
    if (!id || !ticketCode || submitting.current) return
    submitting.current = true
    setResult(undefined)
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const next = await post<CheckIn>('/staff/events/' + id + '/check-in', { ticketCode })
      setResult(next)
      if (next.status === 'CHECKED_IN' && next.attendeeName) {
        const entry = { code: ticketCode.toUpperCase(), name: next.attendeeName, at: next.checkedInAt }
        setRecent(entries => [entry, ...entries.filter(previous => previous.code !== entry.code)].slice(0, 5))
      }
      setLastCode(ticketCode)
      setRevision(value => value + 1)
      setCode('')
    } catch (failure) { setError(errorMessage(failure)) }
    finally { submitting.current = false; setBusy(false) }
  }
  return <div className="check-in-screen">
    <header className="check-in-heading">
      <div><div className="eyebrow">{organizer ? 'Organizer' : 'Door Staff'} / {displayName ?? username}</div><h1>Check in.</h1></div>
      <div className="check-in-counter" aria-live="polite">
        <strong>{counts.data?.checkedIn ?? '—'}</strong><span>Checked in</span>
      </div>
    </header>
    <section className="card check-in-event" aria-label="Active event">
      <EventPicker value={id} label="Active event" disabled={busy} includeDrafts={false} onChange={next => {
        setId(next); setResult(undefined); setError(''); setNotice(''); setRecent([])
      }} />
      <p>{counts.data ? counts.data.registered + ' registered · Asia/Manila' : id && !counts.error
        ? 'Loading check-in totals…' : 'Check-in times use Asia/Manila.'}</p>
      {counts.error && <Notice tone="error">{counts.error}</Notice>}
    </section>
    <section className="card check-in-actions" aria-label="Check in an attendee">
      <CameraScanner key={id} enabled={!!id} busy={busy} scan={checkIn} />
      <form className="manual-check-in" onSubmit={submit}>
        <Field id="check-in-code" label="Manual ticket code" value={code} onChange={event => setCode(event.target.value)}
          autoCapitalize="characters" autoComplete="off" maxLength={40} required disabled={busy} />
        <button disabled={busy || !id || !code.trim()}>{busy ? 'Checking…' : 'Check in attendee'}</button>
      </form>
      {error && <Notice tone="error">{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}
      {result && <Notice tone={tones[result.status]}><strong>{result.message}</strong>
        {result.attendeeName && <div>{result.attendeeName}</div>}
        {result.checkedInAt && <div>{date(result.checkedInAt)} at {time(result.checkedInAt)}</div>}
      </Notice>}
      {organizer && (result?.status === 'CHECKED_IN' || result?.status === 'ALREADY_CHECKED_IN') &&
        <button className="secondary" disabled={busy} onClick={undo}>Undo check-in</button>}
    </section>
    {id && <section className="card recent-check-ins" aria-labelledby="recent-check-in-heading">
      <h2 id="recent-check-in-heading">Recent check-ins</h2>
      {!recent.length ? <p>No check-ins recorded here yet.</p> : <ul>
        {recent.map(entry => <li key={entry.code}>
          <div><strong>{entry.name}</strong><span className="cell-secondary">{entry.code}{entry.at && ' · ' + time(entry.at)}</span></div>
          <span className="pill checked_in">Checked in</span>
        </li>)}
      </ul>}
    </section>}
  </div>
}
