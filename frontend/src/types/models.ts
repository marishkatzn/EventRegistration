export type PublicationStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED'
export type RegistrationStatus = 'CONFIRMED' | 'CHECKED_IN' | 'WAITLISTED' | 'CANCELLED'
export const registrationLabels: Record<RegistrationStatus, string> = {
  CONFIRMED: 'Confirmed', CHECKED_IN: 'Checked in', WAITLISTED: 'Waitlisted', CANCELLED: 'Cancelled',
}

export interface EventInfo {
  id: string
  title: string
  description: string
  venue: string
  startsAt: string
  endsAt: string
  capacity: number
  remaining: number
  status: 'OPEN' | 'FULL' | 'ENDED' | 'DRAFT' | 'CLOSED'
  publicationStatus: PublicationStatus
  registered: number
}

export interface Ticket {
  eventTitle: string
  venue: string
  startsAt: string
  endsAt: string
  attendeeName: string
  ticketCode: string
  qrCode: string | null
  status: RegistrationStatus
  position: number | null
  emailQueued?: boolean
}

export interface CheckIn {
  status: 'CHECKED_IN' | 'ALREADY_CHECKED_IN' | 'INVALID_TICKET' | 'UNAVAILABLE' | 'WAITLISTED' | 'CANCELLED'
  message: string
  attendeeName?: string
  checkedInAt?: string
}

export interface AttendeeList {
  capacity: number
  registered: number
  checkedIn: number
  attendees: {
    fullName: string
    email: string
    mobile: string
    ticketCode: string
    registeredAt: string
    status: RegistrationStatus
    checkedInAt: string | null
    checkedInBy: string | null
    promotedBy: string | null
    position: number | null
  }[]
}
