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

export function CheckInPage() {
  const [params] = useSearchParams()
  const organizer = useStaffSession().role === 'ORGANIZER'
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

  async function undo() {
    if (submitting.current || !window.confirm("Undo this attendee's check-in?")) return
    submitting.current = true
    setBusy(true); setError(''); setNotice('')
    try {
      await post('/staff/events/' + id + '/attendees/' + encodeURIComponent(lastCode) + '/undo-check-in')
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
      setLastCode(ticketCode)
      setRevision(value => value + 1)
      setCode('')
    } catch (failure) { setError(errorMessage(failure)) }
    finally { submitting.current = false; setBusy(false) }
  }
  return <div className="narrow"><h1>Event check-in</h1><section className="card">
    <form onSubmit={submit}>
      <EventPicker value={id} disabled={busy} includeDrafts={false} onChange={next => { setId(next); setResult(undefined); setError(''); setNotice('') }} />
      <Field id="check-in-code" label="Ticket code" value={code} onChange={event => setCode(event.target.value)}
        autoCapitalize="characters" autoComplete="off" maxLength={40} required disabled={busy} />
      <button disabled={busy || !id || !code.trim()}>{busy ? 'Checking…' : 'Check in'}</button>
    </form>
    <CameraScanner key={id} enabled={!!id} busy={busy} scan={checkIn} />
    {id && (counts.error ? <Notice tone="error">{counts.error}</Notice> : <Notice>
      {counts.data ? counts.data.checkedIn + ' / ' + counts.data.registered + ' checked in' : 'Loading check-in totals…'}
    </Notice>)}
    {error && <Notice tone="error">{error}</Notice>}
    {notice && <Notice tone="success">{notice}</Notice>}
    {result && <Notice tone={tones[result.status]}><strong>{result.message}</strong>
      {result.attendeeName && <div>{result.attendeeName}</div>}
      {result.checkedInAt && <div>{date(result.checkedInAt)} at {time(result.checkedInAt)}</div>}
    </Notice>}
    {organizer && (result?.status === 'CHECKED_IN' || result?.status === 'ALREADY_CHECKED_IN') &&
      <button className="secondary" disabled={busy} onClick={undo}>Undo check-in</button>}
  </section></div>
}
