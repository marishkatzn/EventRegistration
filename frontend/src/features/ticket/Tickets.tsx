import { useRef, useState, type FormEvent } from 'react'
import { Ticket as TicketIcon } from 'lucide-react'
import { Field, Notice } from '../../components/UI'
import { errorMessage, post } from '../../services/api'
import { registrationLabels, type Ticket } from '../../types/models'
import { date, time } from '../../utils/dates'

export function TicketCard({ ticket, heading = 'Your ticket' }: { ticket: Ticket; heading?: string }) {
  const [copyMessage, setCopyMessage] = useState('')
  const codeElement = useRef<HTMLElement>(null)

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(ticket.ticketCode)
      setCopyMessage('Code copied')
    } catch {
      const selection = window.getSelection()
      if (!selection || !codeElement.current) return
      const range = document.createRange()
      range.selectNodeContents(codeElement.current)
      selection.removeAllRanges()
      selection.addRange(range)
      setCopyMessage('Code selected for copying')
    }
  }

  const startDate = date(ticket.startsAt)
  const endDate = date(ticket.endsAt)
  return <section className="card ticket" aria-label={heading}>
    <h2 className="ticket-heading"><TicketIcon size={20} aria-hidden="true" />{heading}</h2>
    <div className="ticket-paper">
      <div className="ticket-art" aria-hidden="true"><span /><span /><span /><span /><span /></div>
      <div className="ticket-body">
        <div className="ticket-title">
          <h3>{ticket.eventTitle}</h3>
          <span className={'pill ' + ticket.status.toLowerCase()}>{registrationLabels[ticket.status]}</span>
        </div>
        <dl className="ticket-details">
          <div><dt>Date</dt><dd>{startDate}</dd></div>
          <div><dt>Time (Manila)</dt><dd>{time(ticket.startsAt)} – {time(ticket.endsAt)}
            {endDate !== startDate && <span className="ticket-end-date">Ends {endDate}</span>}</dd></div>
          <div className="ticket-venue"><dt>Venue</dt><dd>{ticket.venue}</dd></div>
          <div className="ticket-venue"><dt>Attendee</dt><dd>{ticket.attendeeName}</dd></div>
        </dl>
      </div>
      <div className="ticket-stub">
        {ticket.status === 'WAITLISTED' && <Notice tone="warning">
          {ticket.position != null ? 'You are #' + ticket.position + ' on the waitlist.' : 'Your waitlist position changed. Look up your ticket again.'}
        </Notice>}
        {ticket.status === 'CANCELLED' && <Notice>This registration has been cancelled. The code is no longer valid for check-in.</Notice>}
        {ticket.qrCode && <img src={ticket.qrCode} width="184" height="184" alt="QR code for your event ticket" />}
        <p className="ticket-code"><span>{ticket.status === 'WAITLISTED' ? 'Reference code' : 'Ticket code'}</span><code ref={codeElement}>{ticket.ticketCode}</code></p>
        <button type="button" className="secondary mt-2" onClick={() => void copyCode()}>Copy code</button>
        {copyMessage && <p role="status">{copyMessage}</p>}
        {ticket.emailQueued && <Notice tone="success">Confirmation email queued for delivery.</Notice>}
      </div>
    </div>
    <p className="ticket-reminder">Keep this code and your registration email to look up your status.</p>
  </section>
}

export function TicketLookup() {
  const [ticket, setTicket] = useState<Ticket>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ownership, setOwnership] = useState<{ ticketCode: FormDataEntryValue | null; email: FormDataEntryValue | null }>()
  async function cancel() {
    if (!ownership || !window.confirm('Cancel this registration? Your ticket will no longer be valid.')) return
    setBusy(true); setError('')
    try { setTicket(await post<Ticket>('/tickets/cancel', ownership)) }
    catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setTicket(undefined)
    setError('')
    setBusy(true)
    const lookup = { ticketCode: data.get('code'), email: data.get('email') }
    try { setTicket(await post<Ticket>('/tickets/lookup', lookup)); setOwnership(lookup) }
    catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }
  return <div className="narrow">
    <h1>Find your ticket</h1>
    <section className="card"><form onSubmit={submit}>
      <Field id="lookup-code" name="code" label="Ticket code" required autoCapitalize="characters" maxLength={40} />
      <Field id="lookup-email" name="email" label="Registration email" required type="email" autoComplete="email" maxLength={254} />
      {error && <Notice tone="error">{error}</Notice>}
      <button disabled={busy}>{busy ? 'Searching…' : 'Find ticket'}</button>
    </form></section>
    {ticket && <TicketCard ticket={ticket} />}
    {(ticket?.status === 'CONFIRMED' || ticket?.status === 'WAITLISTED') &&
      <button className="secondary mt-4" disabled={busy} onClick={cancel}>Cancel registration</button>}
  </div>
}
