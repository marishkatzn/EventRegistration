import { useState, type FormEvent } from 'react'
import { Field, Notice } from '../../components/UI'
import { useApi } from '../../hooks/useApi'
import type { EventInfo } from '../../types/models'
import { date, time } from '../../utils/dates'
import type { StaffAccount } from './StaffAccounts'

type AuditEntry = { id: string; action: string; actor: string; actorName: string | null; targetType: string;
  targetName: string | null; event: string | null; description: string; createdAt: string }
const actions = ['EVENT_CREATED', 'EVENT_EDITED', 'EVENT_PUBLISHED', 'EVENT_CLOSED', 'REGISTRATION_CANCELLED',
  'WAITLIST_PROMOTED', 'CHECKED_IN', 'CHECK_IN_UNDONE', 'STAFF_CREATED', 'STAFF_ROLE_UPDATED',
  'STAFF_DEACTIVATED', 'STAFF_ACTIVATED', 'STAFF_NAME_UPDATED', 'STAFF_PASSWORD_RESET']
const label = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replaceAll('_', ' ')

export function AuditLogs() {
  const [filters, setFilters] = useState('')
  const [page, setPage] = useState(0)
  const events = useApi<EventInfo[]>('/staff/events')
  const staff = useApi<StaffAccount[]>('/staff/accounts')
  const { data, error } = useApi<{ entries: AuditEntry[]; hasNext: boolean }>(
    '/staff/audit?page=' + page + (filters ? '&' + filters : ''))
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new URLSearchParams()
    new FormData(event.currentTarget).forEach((value, key) => { if (String(value).trim()) values.set(key, String(value)) })
    setPage(0); setFilters(values.toString())
  }
  return <><h1>Audit logs</h1>
    <section className="card"><form onSubmit={submit}>
      <Field id="audit-search" name="search" label="Search actions, staff, events, or attendees" type="search" maxLength={150} />
      <div className="field"><label htmlFor="audit-action">Action</label>
        <select id="audit-action" name="action"><option value="">All actions</option>
          {actions.map(action => <option key={action} value={action}>{label(action)}</option>)}</select></div>
      <div className="field"><label htmlFor="audit-staff">Staff member</label>
        <select id="audit-staff" name="staffId"><option value="">All actors</option>
          {staff.data?.map(account => <option key={account.id} value={account.id}>{account.name} ({account.username})</option>)}</select></div>
      <div className="field"><label htmlFor="audit-event">Event</label>
        <select id="audit-event" name="eventId"><option value="">All events</option>
          {events.data?.map(event => <option key={event.id} value={event.id}>{event.title}</option>)}</select></div>
      <Field id="audit-from" name="from" label="From date (Manila)" type="date" />
      <Field id="audit-to" name="to" label="To date (Manila)" type="date" />
      <div className="actions"><button>Apply filters</button><button className="secondary" type="reset"
        onClick={() => { setPage(0); setFilters('') }}>Clear filters</button></div>
    </form></section>
    {(events.error || staff.error) && <Notice tone="error">Some filter choices could not be loaded.</Notice>}
    {error ? <Notice tone="error">{error}</Notice> : !data ? <Notice>Loading audit logs…</Notice> :
      !data.entries.length ? <Notice>No audit entries found.</Notice> :
        <div className="table-wrap card mt-4" tabIndex={0} role="region" aria-label="Audit results">
          <table><thead><tr>{['Action', 'Actor', 'Event', 'Affected record', 'Description', 'Date and time'].map(text =>
            <th scope="col" key={text}>{text}</th>)}</tr></thead>
          <tbody>{data.entries.map(row => <tr key={row.id}><td>{label(row.action)}</td><td>{row.actorName ?? row.actor}</td>
            <td>{row.event ?? '—'}</td><td>{label(row.targetType)}<br />{row.targetName ?? 'Name unavailable'}</td>
            <td>{row.description}</td><td>{date(row.createdAt)}<br />{time(row.createdAt)}</td></tr>)}</tbody></table>
        </div>}
    <div className="actions mt-4">
      <button className="secondary" disabled={!page || !data} onClick={() => setPage(value => value - 1)}>Previous</button>
      <span>Page {page + 1}</span>
      <button className="secondary" disabled={!data?.hasNext} onClick={() => setPage(value => value + 1)}>Next</button>
    </div>
  </>
}
