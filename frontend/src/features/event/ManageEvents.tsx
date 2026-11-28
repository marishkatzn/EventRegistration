import { useState, type FormEvent } from 'react'
import { EventFacts, Field, Notice } from '../../components/UI'
import { useApi } from '../../hooks/useApi'
import { errorMessage, fieldErrors, post, write } from '../../services/api'
import type { EventInfo, PublicationStatus } from '../../types/models'

const statuses: PublicationStatus[] = ['DRAFT', 'PUBLISHED', 'CLOSED']

function manilaFields(value: string) {
  const local = new Date(new Date(value).getTime() + 8 * 3600000).toISOString()
  return { date: local.slice(0, 10), time: local.slice(11, 16) }
}

function EventForm({ event, onSave, onCancel }: { event?: EventInfo; onSave: () => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const starts = event && manilaFields(event.startsAt)
  const ends = event && manilaFields(event.endsAt)
  const options = event?.publicationStatus === 'CLOSED' ? ['CLOSED']
    : event?.publicationStatus === 'PUBLISHED' ? ['PUBLISHED', 'CLOSED'] : statuses

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = Object.fromEntries(new FormData(e.currentTarget))
    if (String(form.endDate || form.date) + 'T' + String(form.endTime) <= String(form.date) + 'T' + String(form.startTime)) {
      setFields({ endTime: 'End time must be after start time' })
      return
    }
    if (form.status !== (event?.publicationStatus ?? 'DRAFT')
        && !window.confirm('Save this event as ' + String(form.status).toLowerCase() + '?')) return
    setBusy(true); setFields({}); setError('')
    try {
      await write(event ? 'put' : 'post', '/staff/events' + (event ? '/' + event.id : ''),
        { ...form, endDate: form.endDate || null, capacity: Number(form.capacity) })
      onSave()
    } catch (failure) {
      const errors = fieldErrors(failure)
      setFields({ ...errors, endTime: errors.timeRangeValid ?? errors.endTime })
      setError(errorMessage(failure))
    } finally { setBusy(false) }
  }
  return <section className="card narrow">
    <h2>{event ? 'Edit event' : 'Create event'}</h2>
    <form onSubmit={submit}>
      <Field id="event-title" name="title" label="Title" defaultValue={event?.title} required maxLength={255} error={fields.title} />
      <div className="field"><label htmlFor="event-description">Description</label>
        <textarea id="event-description" name="description" defaultValue={event?.description} required maxLength={10000}
          aria-invalid={!!fields.description} aria-describedby={fields.description ? 'desc-error' : undefined} rows={4} />
        {fields.description && <small id="desc-error">{fields.description}</small>}
      </div>
      <Field id="event-venue" name="venue" label="Venue" defaultValue={event?.venue} required maxLength={255} error={fields.venue} />
      <Field id="event-date" name="date" label="Date (Manila)" type="date" defaultValue={starts?.date} required error={fields.date} />
      <Field id="event-start" name="startTime" label="Start time" type="time" defaultValue={starts?.time} required error={fields.startTime} />
      <Field id="event-end-date" name="endDate" label="End date (optional for overnight events)" type="date"
        defaultValue={ends?.date !== starts?.date ? ends?.date : undefined} error={fields.endDate} />
      <Field id="event-end" name="endTime" label="End time" type="time" defaultValue={ends?.time} required error={fields.endTime} />
      <Field id="event-capacity" name="capacity" label="Capacity" type="number" min={1} defaultValue={event?.capacity ?? 30}
        required error={fields.capacity} />
      <div className="field"><label htmlFor="event-status">Status</label>
        <select id="event-status" name="status" defaultValue={event?.publicationStatus ?? 'DRAFT'}>
          {options.map(value => <option key={value}>{value}</option>)}
        </select>{fields.status && <small>{fields.status}</small>}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="actions"><button disabled={busy}>Save event</button>
        <button type="button" className="secondary" onClick={onCancel} disabled={busy}>Cancel</button></div>
    </form>
  </section>
}

export function ManageEvents() {
  const [editing, setEditing] = useState<EventInfo | 'new'>()
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useApi<EventInfo[]>('/staff/events', revision)
  const matches = request.data?.filter(event => (!filter || event.publicationStatus === filter)
    && (event.title + ' ' + event.venue).toLowerCase().includes(search.trim().toLowerCase()))

  async function change(event: EventInfo, action: 'publish' | 'close') {
    if (!window.confirm((action === 'publish' ? 'Publish ' : 'Close ') + event.title + '?')) return
    setBusy(true); setError(''); setNotice('')
    try {
      await post('/staff/events/' + event.id + '/' + action)
      setNotice(action === 'publish' ? 'Event published' : 'Event closed')
      setRevision(value => value + 1)
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }
  if (editing) return <EventForm key={editing === 'new' ? 'new' : editing.id}
    event={editing === 'new' ? undefined : editing} onCancel={() => setEditing(undefined)}
    onSave={() => { setEditing(undefined); setRevision(value => value + 1); setNotice('Event saved') }} />
  return <>
    <div className="card-top"><h1>Manage events</h1><button onClick={() => setEditing('new')}>Create event</button></div>
    <div className="card event-grid">
      <Field id="event-search" label="Search events" type="search" value={search} onChange={e => setSearch(e.target.value)} />
      <div className="field"><label htmlFor="status-filter">Status</label>
        <select id="status-filter" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">All statuses</option>{statuses.map(value => <option key={value}>{value}</option>)}
        </select></div>
    </div>
    {notice && <Notice tone="success">{notice}</Notice>}
    {(error || request.error) && <Notice tone="error">{error || request.error}</Notice>}
    {!request.data && !request.error && <Notice>Loading events…</Notice>}
    {matches?.length === 0 && <Notice>No matching events.</Notice>}
    <div className="event-grid mt-4">{matches?.map(event => <article className="card" key={event.id}>
      <div className="card-top"><h2>{event.title}</h2><span className="pill">{event.publicationStatus}</span></div>
      <EventFacts {...event} /><p>{event.registered} / {event.capacity} registered</p>
      <div className="actions">
        <button className="secondary" disabled={busy} onClick={() => setEditing(event)}>Edit event</button>
        {event.publicationStatus === 'DRAFT' && <button disabled={busy} onClick={() => change(event, 'publish')}>Publish event</button>}
        {event.publicationStatus !== 'CLOSED' && <button className="secondary" disabled={busy}
          onClick={() => change(event, 'close')}>Close event</button>}
      </div>
    </article>)}</div>
  </>
}
