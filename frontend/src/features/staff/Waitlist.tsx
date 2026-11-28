import { useState } from 'react'
import { EventPicker } from '../../components/EventPicker'
import { Notice } from '../../components/UI'
import { useApi } from '../../hooks/useApi'
import { errorMessage, post } from '../../services/api'
import type { AttendeeList, EventInfo } from '../../types/models'
import { date, time } from '../../utils/dates'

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
  return <><h1>Waitlist</h1><section className="card">
    <EventPicker value={id} onChange={value => { setId(value); setError(''); setNotice('') }} disabled={busy} />
    {id && data && <div className="actions mt-4"><button disabled={busy || !next || available < 1
      || selected?.status !== 'OPEN'} onClick={promote}>Promote next attendee</button>
      <span>{available} available {available === 1 ? 'spot' : 'spots'}</span></div>}
  </section>
    {notice && <Notice tone="success">{notice}</Notice>}
    {(error || loadError) && <Notice tone="error">{error || loadError}</Notice>}
    {id && !data && !loadError && <Notice>Loading waitlist…</Notice>}
    {data && !next && <Notice>The waitlist is empty.</Notice>}
    {data && next && <div className="card table-wrap mt-4" tabIndex={0} role="region" aria-label="Waitlist">
      <table><thead><tr>{['Position', 'Name', 'Email', 'Mobile', 'Reference', 'Joined'].map(label =>
        <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{data.attendees.map(row => <tr key={row.ticketCode}><td>#{row.position}</td><td>{row.fullName}</td>
          <td>{row.email}</td><td>{row.mobile}</td><td><code>{row.ticketCode}</code></td>
          <td>{date(row.registeredAt)} · {time(row.registeredAt)}</td></tr>)}</tbody>
      </table></div>}
  </>
}
