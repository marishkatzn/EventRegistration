import { CalendarDays, ScanLine, Ticket } from 'lucide-react'
import { Link, NavLink, Route, Routes } from 'react-router'
import { Browse, EventDetails } from './features/event/Events'
import { TicketLookup } from './features/ticket/Tickets'
import { StaffGate, SignIn } from './features/auth/Auth'
import { CheckInPage } from './features/checkin/CheckIn'
import { ManageEvents } from './features/event/ManageEvents'
import { Dashboard } from './features/staff/Dashboard'
import { Waitlist } from './features/staff/Waitlist'
import { StaffAccounts } from './features/staff/StaffAccounts'
import { AuditLogs } from './features/staff/AuditLogs'
import { Attendees } from './features/staff/Attendees'

export default function App() {
  return <>
    <header className="site-header"><div className="shell header-inner">
      <Link to="/" className="brand"><span><CalendarDays size={21} /></span>Cebu Events</Link>
      <nav aria-label="Main navigation">
        <NavLink to="/" end>Events</NavLink>
        <NavLink to="/tickets"><Ticket size={17} /> Find ticket</NavLink>
        <NavLink to="/staff"><ScanLine size={17} /> Staff</NavLink>
      </nav>
    </div></header>
    <main className="shell main"><Routes>
      <Route index element={<Browse />} />
      <Route path="/events/:id" element={<EventDetails />} />
      <Route path="/tickets" element={<TicketLookup />} />
      <Route path="/staff/sign-in" element={<SignIn />} />
      <Route path="/staff" element={<StaffGate />}>
        <Route index element={<Dashboard />} />
        <Route path="events" element={<ManageEvents />} />
        <Route path="waitlist" element={<Waitlist />} />
        <Route path="check-in" element={<CheckInPage />} />
        <Route path="attendees" element={<Attendees />} />
        <Route path="accounts" element={<StaffAccounts />} />
        <Route path="audit" element={<AuditLogs />} />
      </Route>
      <Route path="*" element={<><h1>Page not found</h1><Link to="/">Browse events</Link></>} />
    </Routes></main>
    <footer><div className="shell">Cebu Events <span>Times shown in Asia/Manila</span></div></footer>
  </>
}
