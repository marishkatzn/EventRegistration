import { useState, type FormEvent } from 'react'
import { EventPicker } from '../../components/EventPicker'
import { Field, Notice } from '../../components/UI'
import { useApi } from '../../hooks/useApi'
import { api, errorMessage, post } from '../../services/api'
import { registrationLabels, type AttendeeList } from '../../types/models'
import { date, time } from '../../utils/dates'

export function Attendees() {
  const [id, setId] = useState('')
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  async function change(code: string, action: 'cancel' | 'undo-check-in') {
    if (!window.confirm(action === 'cancel' ? 'Cancel this registration?' : "Undo this attendee's check-in?")) return
    setBusy(true); setActionError(''); setNotice('')
    try {
      await post('/staff/events/' + id + '/attendees/' + encodeURIComponent(code) + '/' + action)
      setNotice(action === 'cancel' ? 'Registration cancelled' : 'Check-in undone')
      setRevision(value => value + 1)
    } catch (failure) { setActionError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  async function exportCsv() {
    setBusy(true); setActionError('')
    try {
      const response = await api.get<Blob>('/staff/events/' + id + '/attendees.csv', { responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = /filename="([^"]+)"/.exec(String(response.headers['content-disposition']))?.[1] ?? 'attendees.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (failure) { setActionError(errorMessage(failure, 'Could not export the attendee list.')) }
    finally { setBusy(false) }
  }

  const { data, error } = useApi<AttendeeList>(id ? '/staff/events/' + id + '/attendees?search=' + encodeURIComponent(search) : '', revision)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(query.trim())
  }
  return <>
    <h1>Attendees</h1>
    <section className="card">
      <EventPicker value={id} disabled={busy} onChange={next => {
        setId(next); setQuery(''); setSearch(''); setNotice(''); setActionError('')
      }} />
      {id && <form className="search" onSubmit={submit}>
        <Field id="attendee-search" label="Search by name or ticket code" type="search" value={query}
          onChange={event => setQuery(event.target.value)} />
        <button>Search</button>
      </form>}
      {id && <button className="secondary mt-4" disabled={busy} onClick={exportCsv}>Export CSV</button>}
    </section>
    {notice && <Notice tone="success">{notice}</Notice>}
    {actionError && <Notice tone="error">{actionError}</Notice>}
    {error ? <Notice tone="error">{error}</Notice> : id && !data ? <Notice>Loading attendees…</Notice> : null}
    {data && <>
      <div className="summary">
        <div className="card"><span>Registered</span><strong>{data.registered} / {data.capacity}</strong></div>
        <div className="card"><span>Checked in</span><strong>{data.checkedIn} / {data.registered}</strong></div>
      </div>
      {!data.attendees.length ? <Notice>{search ? 'No matching attendees.' : 'No registrations yet.'}</Notice> :
        <div className="table-wrap card" tabIndex={0} role="region" aria-label="Attendee registrations">
          <table><thead><tr>{['Full name', 'Email', 'Mobile', 'Ticket code', 'Registered', 'Status', 'Promoted by', 'Checked in by', 'Actions']
            .map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{data.attendees.map(row => <tr key={row.ticketCode}>
              <td>{row.fullName}</td><td>{row.email}</td><td>{row.mobile}</td><td><code>{row.ticketCode}</code></td>
              <td>{date(row.registeredAt)}<br />{time(row.registeredAt)}</td>
              <td><span className={'pill ' + (row.status === 'CHECKED_IN' ? 'open' : row.status.toLowerCase())}>
                {registrationLabels[row.status]}</span></td>
              <td>{row.promotedBy ?? '—'}</td><td>{row.checkedInBy ?? '—'}</td>
              <td>{row.status === 'CHECKED_IN'
                ? <button className="secondary" disabled={busy} onClick={() => change(row.ticketCode, 'undo-check-in')}>Undo check-in</button>
                : row.status !== 'CANCELLED' && <button className="secondary" disabled={busy}
                  onClick={() => change(row.ticketCode, 'cancel')}>Cancel registration</button>}</td>
            </tr>)}</tbody></table>
        </div>}
    </>}
  </>
}
