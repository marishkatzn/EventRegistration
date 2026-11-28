import { CalendarDays, ListChecks, Users } from 'lucide-react'
import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi'
import { EventFacts, Notice } from '../../components/UI'
import type { EventInfo } from '../../types/models'

type Stats = { event: EventInfo; confirmed: number; checkedIn: number; waitlisted: number; cancelled: number; noShows: number | null; ended: boolean }

export function Dashboard() {
  const { data, error } = useApi<Stats[]>('/staff/dashboard')
  const upcoming = data?.filter(item => !item.ended) ?? []
  const total = (field: 'confirmed' | 'checkedIn' | 'waitlisted') => data?.reduce((sum, item) => sum + item[field], 0)
  return <>
    <div className="card-top"><h1>Staff dashboard</h1><Link className="button secondary" to="/staff/events">Manage events</Link></div>
    {error ? <Notice tone="error">{error}</Notice> : !data ? <Notice>Loading dashboard…</Notice> : <>
      <div className="event-grid">
        <div className="card"><CalendarDays aria-hidden="true" /><p>Upcoming events</p><strong>{upcoming.length}</strong></div>
        <div className="card"><Users aria-hidden="true" /><p>Active registrations</p><strong>{(total('confirmed') ?? 0) + (total('checkedIn') ?? 0)}</strong></div>
        <div className="card"><ListChecks aria-hidden="true" /><p>Checked in</p><strong>{total('checkedIn')}</strong></div>
        <div className="card"><Users aria-hidden="true" /><p>Waitlisted</p><strong>{total('waitlisted')}</strong></div>
      </div>
      <EventOverview title="Upcoming and in-progress events" items={upcoming} />
      <EventOverview title="Past events" items={data.filter(item => !upcoming.includes(item))} />
    </>}
  </>
}

function EventOverview({ title, items }: { title: string; items: Stats[] }) {
  return <section className="mt-8">
    <h2>{title}</h2>
    {!items.length ? <Notice>No events.</Notice> : <div className="event-grid">{items.map(({ event, ...counts }) => (
      <article className="card" key={event.id}>
        <div className="card-top"><h3>{event.title}</h3><span className="pill">{event.publicationStatus}</span></div>
        <EventFacts {...event} />
        <label>Capacity used · {event.registered} / {event.capacity}
          <progress value={event.registered} max={event.capacity} /></label>
        <label>Checked in · {counts.checkedIn} / {event.registered}
          <progress value={counts.checkedIn} max={Math.max(1, event.registered)} /></label>
        <dl className="stats-list">
          <dt>Confirmed, awaiting check-in</dt><dd>{counts.confirmed}</dd>
          <dt>Waitlisted</dt><dd>{counts.waitlisted}</dd>
          <dt>Cancelled</dt><dd>{counts.cancelled}</dd>
          <dt>Available spots</dt><dd>{event.remaining}</dd>
          {counts.noShows != null && <><dt>No-shows</dt><dd>{counts.noShows}</dd></>}
        </dl>
        {event.publicationStatus !== 'DRAFT' && <Link className="button secondary"
          to={'/staff/check-in?event=' + event.id}>Check-in</Link>}
      </article>
    ))}</div>}
  </section>
}
