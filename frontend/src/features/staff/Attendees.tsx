import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { EventPicker } from '../../components/EventPicker'
import { Field, Notice } from '../../components/UI'
import { DataTable, Metric, TableRow, WorkspaceHeading } from '../../components/WorkspaceUI'
import { useApi } from '../../hooks/useApi'
import { api, errorMessage, post } from '../../services/api'
import { registrationLabels, type AttendeeList } from '../../types/models'
import { date, time } from '../../utils/dates'
const columns = ['Attendee', 'Ticket code', 'Registered', 'Status', 'Promoted by', 'Checked in by', 'Actions'] as const

export function Attendees() {
  const [params] = useSearchParams()
  const [id, setId] = useState(params.get('event') ?? '')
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
    <WorkspaceHeading title="Attendees" description="Manage registrations and attendance.">
      {id && <button className="secondary" disabled={busy} onClick={exportCsv}>Export CSV</button>}
    </WorkspaceHeading>
    <section className="card workspace-filters">
      <EventPicker value={id} disabled={busy} onChange={next => {
        setId(next); setQuery(''); setSearch(''); setNotice(''); setActionError('')
      }} />
      {id && <form className="search" onSubmit={submit}>
        <Field id="attendee-search" label="Search by name or ticket code" type="search" value={query}
          onChange={event => setQuery(event.target.value)} />
        <button>Search</button>
      </form>}
    </section>
    {notice && <Notice tone="success">{notice}</Notice>}
    {actionError && <Notice tone="error">{actionError}</Notice>}
    {error ? <Notice tone="error">{error}</Notice> : id && !data ? <Notice>Loading attendees…</Notice> : null}
    {data && <>
      <div className="workspace-metrics">
        <Metric label="Registered" value={data.registered}>Capacity {data.capacity}</Metric>
        <Metric label="Checked in" value={data.checkedIn} />
        <Metric label="Awaiting check-in" value={data.registered - data.checkedIn} />
        <Metric label="Available spots" value={data.capacity - data.registered} />
      </div>
      {!data.attendees.length ? <Notice>{search ? 'No matching attendees.' : 'No registrations yet.'}</Notice> :
        <DataTable label="Attendee registrations" columns={columns}>
          {data.attendees.map(row => <TableRow key={row.ticketCode} columns={columns} cells={[
              <><strong>{row.fullName}</strong><span className="cell-secondary">{row.email}</span><span className="cell-secondary">{row.mobile}</span></>,
              <code>{row.ticketCode}</code>,
              <>{date(row.registeredAt)}<span className="cell-secondary">{time(row.registeredAt)}</span></>,
              <span className={'pill ' + row.status.toLowerCase()}>{registrationLabels[row.status]}</span>,
              row.promotedBy ?? '—', row.checkedInBy ?? '—',
              row.status === 'CHECKED_IN'
                ? <button className="secondary" disabled={busy} onClick={() => change(row.ticketCode, 'undo-check-in')}>Undo check-in</button>
                : row.status !== 'CANCELLED' && <button className="secondary" disabled={busy}
                  onClick={() => change(row.ticketCode, 'cancel')}>Cancel registration</button>,
          ]} />)}
        </DataTable>}
    </>}
  </>
}
