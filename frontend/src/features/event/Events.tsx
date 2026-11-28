import { Link, useParams } from 'react-router'
import { CalendarRange, Users } from 'lucide-react'
import { EventFacts, Notice } from '../../components/UI'
import { useApi } from '../../hooks/useApi'
import type { EventInfo } from '../../types/models'
import { Register } from '../registration/Register'

const status = { OPEN: 'Open', FULL: 'Full', ENDED: 'Ended', DRAFT: 'Draft', CLOSED: 'Closed' }

function Availability({ event }: { event: EventInfo }) {
  return <span className={'pill ' + event.status.toLowerCase()}>{status[event.status]}</span>
}

export function Browse() {
  const { data, error } = useApi<EventInfo[]>('/events')
  const upcoming = data?.filter(event => event.status !== 'ENDED') ?? []
  const past = data?.filter(event => event.status === 'ENDED').reverse() ?? []
  return <>
    <section className="hero">
      <div><h1>Find your next<br />event in Cebu.</h1>
      <p>Browse upcoming community events and reserve your free spot.</p></div>
      <CalendarRange size={142} strokeWidth={1} aria-hidden="true" />
    </section>
    <section aria-labelledby="upcoming">
      <h2 id="upcoming">Upcoming events</h2>
      {error ? <Notice tone="error">{error}</Notice> : !data ? <Notice>Loading events…</Notice>
        : !upcoming.length ? <Notice>No upcoming events.</Notice> : <EventGrid events={upcoming} />}
    </section>
    {!!past.length && <section className="mt-8" aria-labelledby="past">
      <h2 id="past">Past events</h2>
      <EventGrid events={past} />
    </section>}
  </>
}

function EventGrid({ events }: { events: EventInfo[] }) {
  return <div className="event-grid">{events.map(event => <article className="card event-card" key={event.id}>
    <div className="card-top"><CalendarRange size={24} aria-hidden="true" /><Availability event={event} /></div>
    <h3><Link to={'/events/' + event.id}>{event.title}</Link></h3>
    <EventFacts {...event} />
    <div className="card-bottom">
      {event.status !== 'ENDED' && <span><Users size={17} />{event.remaining} of {event.capacity} spots left</span>}
      <Link className="button secondary" to={'/events/' + event.id}>View details</Link>
    </div>
  </article>)}</div>
}

export function EventDetails() {
  const { id } = useParams()
  const { data: event, error } = useApi<EventInfo>('/events/' + id)
  return <>
    <Link className="back" to="/">All events</Link>
    {error ? <Notice tone="error">{error}</Notice> : !event ? <Notice>Loading event…</Notice> :
      <div className="detail-grid">
        <section className="card">
          <Availability event={event} /><h1>{event.title}</h1><EventFacts {...event} />
          <h2>About this event</h2><p>{event.description}</p>
          {event.status !== 'ENDED' && <p>{event.remaining} of {event.capacity} spots left</p>}
        </section>
        {event.status === 'OPEN' || event.status === 'FULL'
          ? <Register key={event.id} eventId={event.id} waitlist={event.status === 'FULL'} /> :
          <section className="card"><h2>Registration</h2><p>This event has ended.</p>
            <button disabled>Register</button></section>}
      </div>}
  </>
}
