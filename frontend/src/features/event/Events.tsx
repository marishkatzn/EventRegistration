import { useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, ScanLine, Ticket as TicketIcon } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Notice } from '../../components/UI'
import { useApi } from '../../hooks/useApi'
import type { EventInfo, Ticket } from '../../types/models'
import { date, time } from '../../utils/dates'
import { Register } from '../registration/Register'
import { TicketConfirmation } from '../ticket/Tickets'

const availability = { OPEN: 'Available', FULL: 'Full', ENDED: 'Ended', DRAFT: 'Draft', CLOSED: 'Closed' } as const
const eventYear = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Manila' })

function Availability({ status }: Pick<EventInfo, 'status'>) {
  return <span className={'pill event-status ' + status.toLowerCase()}>{availability[status]}</span>
}

function Poster({ event }: { event: EventInfo }) {
  return <div className={'event-poster ' + event.status.toLowerCase()} aria-hidden="true">
    <span className="eyebrow">Cebu / {eventYear.format(new Date(event.startsAt))}</span>
    <strong>{event.title}</strong>
  </div>
}

function EventMeta({ event, detailed = false }: { event: EventInfo; detailed?: boolean }) {
  const startDate = date(event.startsAt)
  const endDate = date(event.endsAt)
  return <div className="event-meta">
    <div><MapPin size={17} aria-hidden="true" /><span>{event.venue}</span></div>
    <div><CalendarDays size={17} aria-hidden="true" /><span>
      {startDate} · {time(event.startsAt)}
      {detailed && <> – {endDate !== startDate && endDate + ', '}{time(event.endsAt)}</>} · PHT
    </span></div>
  </div>
}

function EventCard({ event }: { event: EventInfo }) {
  return <article className="card discovery-card">
    <Poster event={event} />
    <div className="discovery-card-body">
      <div className="event-availability">
        <Availability status={event.status} />
        <span>{event.status === 'OPEN' ? event.remaining + ' spots left'
          : event.status === 'FULL' ? 'Waitlist open' : 'Registration closed'}</span>
      </div>
      <h3>{event.title}</h3>
      <EventMeta event={event} />
      <Link className={'button' + (event.status === 'OPEN' ? '' : ' secondary')}
        to={'/events/' + event.id} aria-label={'View event: ' + event.title}>
        View event <ArrowRight size={17} aria-hidden="true" />
      </Link>
    </div>
  </article>
}

export function Browse() {
  const { data, error } = useApi<EventInfo[]>('/events')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const query = search.trim().toLowerCase()
  const matches = data?.filter(event =>
    (!status || event.status === status) &&
    [event.title, event.venue, event.description].some(text => text.toLowerCase().includes(query)))
  const events = matches && [
    ...matches.filter(event => event.status !== 'ENDED'),
    ...matches.filter(event => event.status === 'ENDED').reverse(),
  ]

  return <div className="event-discovery">
    <section className="hero discovery-hero">
      <div>
        <div className="eyebrow hero-kicker">Cebu · Discover your next experience</div>
        <h1>Good events.<br /><span>Great connections.</span></h1>
        <p>Find something worth showing up for. Register in seconds and get in with a single scan.</p>
        <div className="actions">
          <a className="button" href="#events">Explore events <ArrowRight size={17} aria-hidden="true" /></a>
          <Link className="button hero-outline" to="/tickets" reloadDocument>Find my ticket</Link>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="hero-pass">
          <div className="eyebrow">Your access pass</div>
          <div className="hero-pass-title">You’re in.</div>
          <div className="hero-pass-mark"><ScanLine size={72} strokeWidth={1.5} /></div>
          <div className="hero-pass-stub"><TicketIcon size={17} /> QRegister</div>
        </div>
      </div>
    </section>
    <section id="events" aria-labelledby="event-heading">
      <div className="discovery-heading">
        <div><div className="eyebrow">What’s happening</div>
          <h2 id="event-heading">Explore events</h2><p>Find your next experience in Cebu.</p>
        </div>
        <div className="discovery-controls">
          <input type="search" value={search} aria-label="Search events" placeholder="Search events…"
            onChange={event => setSearch(event.target.value)} />
          <select aria-label="Availability" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All events</option><option value="OPEN">Available</option>
            <option value="FULL">Full</option><option value="ENDED">Ended</option>
          </select>
        </div>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : !events ? <Notice>Loading events…</Notice>
        : !events.length ? <div className="card discovery-empty"><Notice>
          {search.trim() || status ? 'No events match your search.' : 'No events are listed yet.'}
        </Notice></div> : <div className="discovery-grid">
          {events.map(event => <EventCard key={event.id} event={event} />)}
        </div>}
    </section>
  </div>
}

export function EventDetails() {
  const { id } = useParams()
  return <EventDetailsScreen key={id} id={id} />
}

function EventDetailsScreen({ id }: { id: string | undefined }) {
  const { data: event, error } = useApi<EventInfo>('/events/' + id)
  const [ticket, setTicket] = useState<Ticket>()

  if (ticket) return <TicketConfirmation ticket={ticket} />

  return <>
    <Link className="event-crumb" to="/"><ArrowLeft size={16} aria-hidden="true" /> Back to events</Link>
    {error ? <Notice tone="error">{error}</Notice> : !event ? <Notice>Loading event…</Notice> :
      <div className="event-detail">
        <article className="event-detail-info">
          <Poster event={event} />
          <Availability status={event.status} />
          <h1>{event.title}</h1>
          <EventMeta event={event} detailed />
          <section className="event-description" aria-labelledby="about-event">
            <h2 id="about-event">About the event</h2><p>{event.description}</p>
          </section>
          <section className="card event-capacity" aria-label="Event capacity">
            <div><strong>Event capacity</strong><span>{event.registered} / {event.capacity} registered</span></div>
            <progress aria-label="Registered places" max={event.capacity} value={event.registered} />
          </section>
        </article>
        {event.status === 'OPEN' || event.status === 'FULL'
          ? <Register key={event.id} eventId={event.id} waitlist={event.status === 'FULL'} onTicket={setTicket} />
          : <section className="card event-registration"><h2>Registration closed</h2>
            <Notice tone="warning">{event.status === 'ENDED'
              ? 'This event has ended. Registrations are no longer accepted.' : 'This event is not accepting registrations.'}</Notice>
            <Link className="button" to="/">Explore other events</Link>
          </section>}
      </div>}
  </>
}
