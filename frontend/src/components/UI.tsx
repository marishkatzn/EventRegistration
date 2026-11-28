import type { ComponentProps, ReactNode } from 'react'
import { CalendarDays, MapPin } from 'lucide-react'
import { date, time } from '../utils/dates'

export function Notice({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <div className={'notice ' + tone} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>
}

export function Field({ label, error, id, ...props }: ComponentProps<'input'> & { label: string; error?: string }) {
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <input {...props} id={id} aria-invalid={!!error} aria-describedby={error ? id + '-error' : undefined} />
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
