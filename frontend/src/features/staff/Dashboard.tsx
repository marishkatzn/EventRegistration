import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi'
import { EventFacts, Notice } from '../../components/UI'
import { DataTable, Metric, PublicationBadge, TableRow, WorkspaceHeading } from '../../components/WorkspaceUI'
import type { EventInfo } from '../../types/models'
import { useStaffSession } from '../auth/Auth'

type Stats = { event: EventInfo; confirmed: number; checkedIn: number; waitlisted: number; cancelled: number; noShows: number | null; ended: boolean }
const columns = ['Event', 'Status', 'Registrations', 'Waitlist', 'Check-ins', 'Details'] as const

export function Dashboard() {
  const { username, displayName } = useStaffSession()
  const { data, error } = useApi<Stats[]>('/staff/dashboard')
  const upcoming = data?.filter(item => !item.ended && item.event.publicationStatus === 'PUBLISHED')
    .sort((first, second) => Date.parse(first.event.startsAt) - Date.parse(second.event.startsAt))[0]
  const totals = data?.reduce((sum, row) => ({
    capacity: sum.capacity + row.event.capacity,
    registered: sum.registered + row.confirmed + row.checkedIn,
    waitlisted: sum.waitlisted + row.waitlisted,
    checkedIn: sum.checkedIn + row.checkedIn,
  }), { capacity: 0, registered: 0, waitlisted: 0, checkedIn: 0 })
  const percent = (value: number, max: number) => max > 0 ? Math.round(value * 100 / max) + '%' : '0%'

  return <>
    <WorkspaceHeading title={'Welcome, ' + (displayName ?? username) + '.'} description="Track registrations, capacity, and check-ins across your events.">
      <Link className="button" to="/staff/events?create=1">Create event</Link>
    </WorkspaceHeading>
    {error ? <Notice tone="error">{error}</Notice> : !data || !totals ? <Notice>Loading dashboard…</Notice> : <>
      <section className="workspace-metrics" aria-label="Event totals">
        <Metric label="Total capacity" value={totals.capacity}>Across {data.length} events</Metric>
        <Metric label="Registrations" value={totals.registered}>{percent(totals.registered, totals.capacity)} of capacity</Metric>
        <Metric label="Waitlisted" value={totals.waitlisted}>{data.filter(item => item.waitlisted > 0).length} events with queues</Metric>
        <Metric label="Checked in" value={totals.checkedIn}>{percent(totals.checkedIn, totals.registered)} of registrations</Metric>
      </section>
      <div className="workspace-split">
        <section className="card dashboard-capacity" aria-labelledby="capacity-heading">
          <h2 id="capacity-heading">Registration activity</h2>
          <p>Total registrations across all events</p>
          <strong>{totals.registered} / {totals.capacity}</strong>
          <progress aria-label="Total capacity used" value={totals.registered} max={Math.max(1, totals.capacity)} />
          <p>{totals.checkedIn} checked in · {totals.waitlisted} waitlisted</p>
        </section>
        <section className="card" aria-labelledby="upcoming-heading">
          <h2 id="upcoming-heading">Upcoming event</h2>
          {upcoming ? <>
            <h3>{upcoming.event.title}</h3>
            <PublicationBadge status={upcoming.event.publicationStatus} />
            <EventFacts {...upcoming.event} />
            <p>{upcoming.event.registered} of {upcoming.event.capacity} registered</p>
            <Link className="button secondary" to={'/staff/attendees?event=' + upcoming.event.id}>Manage attendees</Link>
          </> : <p>No upcoming published events.</p>}
        </section>
      </div>
      <section className="workspace-section" aria-labelledby="performance-heading">
        <h2 id="performance-heading">Event performance</h2>
        {!data.length ? <Notice>No events yet.</Notice> : <DataTable label="Event performance" columns={columns}>
          {data.map(({ event, ...counts }) => <TableRow key={event.id} columns={columns} cells={[
            <><strong>{event.title}</strong><EventFacts {...event} /></>,
            <PublicationBadge status={event.publicationStatus} />,
            <>{event.registered} / {event.capacity}<progress aria-label={'Capacity used for ' + event.title} value={event.registered} max={event.capacity} /></>,
            counts.waitlisted,
            <>{counts.checkedIn} / {event.registered}</>,
            <details className="event-performance-details">
              <summary>Attendance details</summary>
              <dl className="stats-list">
                <dt>Awaiting check-in</dt><dd>{counts.confirmed}</dd>
                <dt>Cancelled</dt><dd>{counts.cancelled}</dd>
                <dt>Available spots</dt><dd>{event.remaining}</dd>
                {counts.noShows != null && <><dt>No-shows</dt><dd>{counts.noShows}</dd></>}
              </dl>
              {event.publicationStatus !== 'DRAFT' && <Link className="button secondary"
                to={'/staff/check-in?event=' + event.id}>Check-in</Link>}
            </details>,
          ]} />)}
        </DataTable>}
      </section>
    </>}
  </>
}
