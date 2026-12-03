import { useState, type FormEvent } from 'react'
import { Field, Notice } from '../../components/UI'
import { errorMessage, fieldErrors, post } from '../../services/api'
import type { Ticket } from '../../types/models'
import { emailError } from '../../utils/email'

export function Register({ eventId, waitlist = false, onTicket }: {
  eventId: string; waitlist?: boolean; onTicket: (ticket: Ticket) => void
}) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const fullName = String(form.get('fullName')).trim()
    const email = String(form.get('email')).trim()
    const mobile = String(form.get('mobile')).trim()
    const next: Record<string, string> = {}
    if (!fullName) next.fullName = 'Enter your full name'
    const invalidEmail = emailError(email)
    if (invalidEmail) next.email = invalidEmail
    if (!/^09[0-9]{9}$/.test(mobile)) next.mobile = 'Enter an 11-digit number starting with 09'
    setErrors(next)
    setError('')
    if (Object.keys(next).length) return
    setBusy(true)
    try { onTicket(await post<Ticket>('/events/' + eventId + (waitlist ? '/waitlist' : '/registrations'), { fullName, email, mobile })) }
    catch (failure) { setErrors(fieldErrors(failure)); setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  return <section className="card event-registration">
    <h2>{waitlist ? 'Join the waitlist' : 'Reserve your spot'}</h2>
    {waitlist ? <Notice tone="warning">We’ll hold your place in the queue.</Notice>
      : <p>No account needed. Your QR ticket is ready after registration.</p>}
    <form onSubmit={submit} noValidate>
      <Field id="fullName" name="fullName" label="Full name" autoComplete="name" maxLength={120} required error={errors.fullName} />
      <Field id="email" name="email" label="Email address" type="email" autoComplete="email" maxLength={254} required error={errors.email} />
      <Field id="mobile" name="mobile" label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="09171234567" required error={errors.mobile} />
      {error && <Notice tone="error">{error}</Notice>}
      <button disabled={busy}>{busy ? 'Submitting…' : waitlist ? 'Join waitlist' : 'Confirm registration'}</button>
    </form>
    <p className="event-form-hint">Your details are used for registration and ticket lookup.</p>
  </section>
}
