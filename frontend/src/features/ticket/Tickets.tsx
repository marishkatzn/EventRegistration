import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { Field, Notice } from '../../components/UI'
import { errorMessage, post } from '../../services/api'
import { registrationLabels, type Ticket } from '../../types/models'
import { date, time } from '../../utils/dates'
import { emailError } from '../../utils/email'

function TicketCard({ ticket, showLookup = false }: { ticket: Ticket; showLookup?: boolean }) {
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
  const waitlisted = ticket.status === 'WAITLISTED'
  const cancelled = ticket.status === 'CANCELLED'
  return <article className="ticket" aria-label="Your ticket">
    <header className="ticket-header">
      <div className="ticket-header-row">
        <span className="eyebrow">{waitlisted ? 'Waitlist pass' : cancelled ? 'Ticket record' : 'Admit one'}</span>
        <strong>QRegister.</strong>
      </div>
      <h2>{ticket.eventTitle}</h2>
      <p>{startDate} · {time(ticket.startsAt)} – {endDate !== startDate && endDate + ', '}{time(ticket.endsAt)} PHT</p>
      <p>{ticket.venue}</p>
    </header>
    <div className={'ticket-body' + (ticket.qrCode ? ' ticket-body-with-qr' : '')}>
      {ticket.qrCode && <img className="ticket-qr" src={ticket.qrCode} width="218" height="218" alt="QR code for your event ticket" />}
      <div className="ticket-details">
        <span className={'pill ' + ticket.status.toLowerCase()}>{registrationLabels[ticket.status]}</span>
        {waitlisted && <div className="ticket-position">
          <span className="eyebrow">Your queue position</span>
          <strong>{ticket.position == null ? 'Unavailable' : '#' + ticket.position}</strong>
        </div>}
        <p className="ticket-code"><span className="eyebrow">{waitlisted ? 'Reference code' : 'Ticket code'}</span>
          <code ref={codeElement}>{ticket.ticketCode}</code></p>
        <p className="ticket-attendee">{ticket.attendeeName}</p>
        {waitlisted && <Notice tone="warning">If you’re promoted, use this reference and your registration email to retrieve your QR ticket.</Notice>}
        {cancelled && <Notice tone="warning">This registration has been cancelled. The code is no longer valid for check-in.</Notice>}
        {copyMessage && <p role="status">{copyMessage}</p>}
      </div>
    </div>
    <footer className="ticket-footer">
      {ticket.qrCode && <button type="button" onClick={() => window.print()}>Print ticket</button>}
      {showLookup && <Link className={'button' + (waitlisted ? '' : ' secondary')} to="/tickets" reloadDocument>
        {waitlisted ? 'Check my status' : 'Find my ticket'}
      </Link>}
      <button type="button" className="secondary" onClick={() => void copyCode()}>Copy code</button>
    </footer>
  </article>
}

export function TicketConfirmation({ ticket }: { ticket: Ticket }) {
  const waitlisted = ticket.status === 'WAITLISTED'
  return <section className="ticket-confirmation" aria-labelledby="confirmation-title">
    <div className="ticket-page-heading">
      <span className="eyebrow">{waitlisted ? 'Waitlist request received' : 'Registration complete'}</span>
      <h1 id="confirmation-title">{waitlisted ? 'You’re on the list.' : 'You’re going!'}</h1>
      <p>{waitlisted ? 'Keep your reference code to check for a promotion.'
        : 'Save your ticket code and present your QR at the entrance.'}</p>
      {ticket.emailQueued && <Notice tone="success">Confirmation email queued for delivery.</Notice>}
    </div>
    <TicketCard ticket={ticket} showLookup />
  </section>
}

export function TicketLookup() {
  const { hash } = useLocation()
  const linkedCode = new URLSearchParams(hash.slice(1)).get('code')?.trim().toUpperCase() ?? ''
  const prefilledCode = /^(EVT|DEMO)-[0-9A-F]{32}$/.test(linkedCode) ? linkedCode : ''
  const [ticket, setTicket] = useState<Ticket>()
  const [error, setError] = useState('')
  const [fields, setFields] = useState<{ code?: string; email?: string }>({})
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
    const lookup = { ticketCode: String(data.get('code') ?? '').trim(), email: String(data.get('email') ?? '').trim() }
    const code = lookup.ticketCode ? undefined : 'Enter your ticket or reference code'
    const email = emailError(lookup.email)
    setFields({ code, email })
    if (code || email) return
    setBusy(true)
    try { setTicket(await post<Ticket>('/tickets/lookup', lookup)); setOwnership(lookup) }
    catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }
  return <div className={'ticket-lookup' + (ticket ? ' ticket-lookup-with-result' : '')}>
    <div className="ticket-lookup-controls">
      <div className="ticket-page-heading">
        <span className="eyebrow">Your access pass</span>
        <h1>Find my ticket.</h1>
        <p>Use the code and email from your registration.</p>
      </div>
      <section className="card ticket-lookup-form" aria-label="Ticket lookup">
        <form onSubmit={submit} noValidate>
          <Field key={prefilledCode} id="lookup-code" name="code" label="Ticket or reference code" defaultValue={prefilledCode}
            required autoCapitalize="characters" maxLength={40} error={fields.code} />
          <Field id="lookup-email" name="email" label="Email address" required type="email" autoComplete="email" maxLength={254} error={fields.email} />
          {error && <Notice tone="error">{error}</Notice>}
          <button disabled={busy}>{busy && !ticket ? 'Searching…' : 'Find my ticket'}</button>
        </form>
      </section>
    </div>
    <div className="ticket-lookup-result" aria-live="polite">
      {ticket && <TicketCard key={ticket.ticketCode} ticket={ticket} />}
      {(ticket?.status === 'CONFIRMED' || ticket?.status === 'WAITLISTED') &&
        <button type="button" className="secondary ticket-cancel" disabled={busy} onClick={cancel}>
          {busy ? 'Cancelling…' : 'Cancel registration'}
        </button>}
    </div>
  </div>
}
