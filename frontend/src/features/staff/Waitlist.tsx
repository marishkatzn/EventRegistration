import { useState } from 'react'
import { EventPicker } from '../../components/EventPicker'
import { Notice } from '../../components/UI'
import { DataTable, Metric, TableRow, WorkspaceHeading } from '../../components/WorkspaceUI'
import { useApi } from '../../hooks/useApi'
import { errorMessage, post } from '../../services/api'
import type { AttendeeList, EventInfo } from '../../types/models'
import { date, time } from '../../utils/dates'
const columns = ['Position', 'Attendee', 'Reference code', 'Status', 'Joined'] as const

export function Waitlist() {
  const [id, setId] = useState('')
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const { data, error: loadError } = useApi<AttendeeList>(id ? '/staff/events/' + id + '/waitlist' : '', revision)
  const { data: events } = useApi<EventInfo[]>('/staff/events', revision)
  const selected = events?.find(event => event.id === id)
  const next = data?.attendees[0]
  const available = data ? data.capacity - data.registered : 0
  async function promote() {
    if (!next || !window.confirm('Promote ' + next.fullName + ' to confirmed?')) return
    setBusy(true); setNotice(''); setError('')
    try {
      await post('/staff/events/' + id + '/waitlist/promote')
      setNotice('Next attendee promoted. Their reference code now retrieves a confirmed ticket.')
      setRevision(value => value + 1)
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }
  return <><WorkspaceHeading title="Waitlist" description="Fill available spots in the order attendees joined." /><section className="card workspace-filters">
    <EventPicker value={id} onChange={value => { setId(value); setError(''); setNotice('') }} disabled={busy} />
  </section>
    {notice && <Notice tone="success">{notice}</Notice>}
    {(error || loadError) && <Notice tone="error">{error || loadError}</Notice>}
    {id && !data && !loadError && <Notice>Loading waitlist…</Notice>}
    {data && <div className="workspace-metrics two-metrics">
      <Metric label="Available spots" value={available} />
      <Metric label="Waiting" value={data.attendees.length}>First in, first out</Metric>
    </div>}
    {data && !next && <Notice>The waitlist is empty.</Notice>}
    {data && next && <>
      <section className="card waitlist-feature">
        <div><h2>Next in line</h2><strong>{next.fullName}</strong><span className="cell-secondary">{next.ticketCode}</span></div>
        <button disabled={busy || available < 1 || selected?.status !== 'OPEN'} onClick={promote}>Promote next attendee</button>
      </section>
      <DataTable label="Waitlist" columns={columns}>
        {data.attendees.map(row => <TableRow key={row.ticketCode} columns={columns} cells={[
          <>#{row.position}</>,
          <><strong>{row.fullName}</strong><span className="cell-secondary">{row.email}</span><span className="cell-secondary">{row.mobile}</span></>,
          <code>{row.ticketCode}</code>, <span className="pill waitlisted">Waitlisted</span>,
          <>{date(row.registeredAt)}<span className="cell-secondary">{time(row.registeredAt)}</span></>,
        ]} />)}
      </DataTable>
    </>}
  </>
}
