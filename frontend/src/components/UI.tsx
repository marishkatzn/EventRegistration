import { useState, type ComponentProps, type ReactNode } from 'react'
import { CalendarDays, MapPin } from 'lucide-react'
import { date, time } from '../utils/dates'

export function Notice({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <div className={'notice ' + tone} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>
}

export function Field({ label, error, id, type, ...props }: ComponentProps<'input'> & { label: string; error?: string }) {
  const [passwordVisible, setPasswordVisible] = useState(false)
  const isPassword = type === 'password'
  const input = <input {...props} id={id} type={isPassword && passwordVisible ? 'text' : type}
    aria-invalid={!!error} aria-describedby={error ? id + '-error' : undefined} />
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {isPassword ? <div className="password-field">
      {input}
      <button type="button" className="secondary" aria-controls={id} disabled={props.disabled}
        aria-label={passwordVisible ? 'Hide password' : 'Show password'}
        onClick={() => setPasswordVisible(visible => !visible)}>
        {passwordVisible ? 'Hide' : 'Show'}
      </button>
    </div> : input}
    {error && <small id={id + '-error'}>{error}</small>}
  </div>
}

export function EventFacts({ startsAt, endsAt, venue }: { startsAt: string; endsAt: string; venue: string }) {
  return <div className="facts">
    <p><CalendarDays size={18} aria-hidden="true" /><span>{date(startsAt)}<br />
      {time(startsAt)} – {date(endsAt) !== date(startsAt) && date(endsAt) + ', '}{time(endsAt)} (Manila)</span></p>
    <p><MapPin size={18} aria-hidden="true" />{venue}</p>
  </div>
}
