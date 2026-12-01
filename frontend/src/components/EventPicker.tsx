import { Notice } from './UI'
import { useApi } from '../hooks/useApi'
import type { EventInfo } from '../types/models'
import { date } from '../utils/dates'

export function EventPicker({ value, onChange, disabled = false, includeDrafts = true, label = 'Event' }: {
  value: string; onChange: (id: string) => void; disabled?: boolean; includeDrafts?: boolean; label?: string
}) {
  const { data, error } = useApi<EventInfo[]>(includeDrafts ? '/staff/events' : '/staff/check-in/events')
  if (error) return <Notice tone="error">{error}</Notice>
  if (!data) return <Notice>Loading events…</Notice>
  const selectable = data.filter(event => includeDrafts || event.publicationStatus !== 'DRAFT')
  if (!selectable.length) return <Notice>No events available.</Notice>
  return <div className="field">
    <label htmlFor="staff-event">{label}</label>
    <select id="staff-event" value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
      <option value="">Select an event</option>
      {selectable.map(event => <option key={event.id} value={event.id}>{event.title} · {date(event.startsAt)}</option>)}
    </select>
  </div>
}
