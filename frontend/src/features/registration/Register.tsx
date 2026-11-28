import { useState, type FormEvent } from 'react'
import { Field, Notice } from '../../components/UI'
import { errorMessage, fieldErrors, post } from '../../services/api'
import type { Ticket } from '../../types/models'
import { TicketCard } from '../ticket/Tickets'

export function Register({ eventId, waitlist = false }: { eventId: string; waitlist?: boolean }) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ticket, setTicket] = useState<Ticket>()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const fullName = String(form.get('fullName')).trim()
    const email = String(form.get('email')).trim()
    const mobile = String(form.get('mobile')).trim()
    const next: Record<string, string> = {}
    if (!fullName) next.fullName = 'Enter your full name'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email address'
    if (!/^09[0-9]{9}$/.test(mobile)) next.mobile = 'Enter an 11-digit number starting with 09'
    setErrors(next)
    setError('')
    if (Object.keys(next).length) return
    setBusy(true)
    try { setTicket(await post<Ticket>('/events/' + eventId + (waitlist ? '/waitlist' : '/registrations'), { fullName, email, mobile })) }
    catch (failure) { setErrors(fieldErrors(failure)); setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  if (ticket) return <TicketCard ticket={ticket} heading={waitlist ? 'Waitlist confirmation' : 'Registration confirmed'} />
  return <section className="card">
    <h2>{waitlist ? 'Join the waitlist' : 'Reserve your spot'}</h2>
    <p>{waitlist ? 'This event is full. Keep your reference code to check your position.' : 'Registration is free.'}</p>
    <form onSubmit={submit} noValidate>
      <Field id="fullName" name="fullName" label="Full name" autoComplete="name" maxLength={120} required error={errors.fullName} />
      <Field id="email" name="email" label="Email address" type="email" autoComplete="email" maxLength={254} required error={errors.email} />
      <Field id="mobile" name="mobile" label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="09171234567" required error={errors.mobile} />
      {error && <Notice tone="error">{error}</Notice>}
      <button disabled={busy}>{busy ? 'Submitting…' : waitlist ? 'Join Waitlist' : 'Register'}</button>
    </form>
  </section>
}
