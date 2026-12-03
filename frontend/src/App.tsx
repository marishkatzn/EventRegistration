import { useLayoutEffect, useRef } from 'react'
import { Link, Route, Routes, useLocation, useMatch } from 'react-router'
import { SiteHeader } from './components/SiteHeader'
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
  const { pathname, hash } = useLocation()
  const previousPath = useRef(pathname)
  const main = useRef<HTMLElement>(null)
  const staffWorkspace = !!useMatch('/staff/*') && !useMatch('/staff/sign-in')

  useLayoutEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    main.current?.focus({ preventScroll: true })
    const target = hash && document.getElementById(hash.slice(1))
    if (target) target.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    {!staffWorkspace && <SiteHeader />}
    <main ref={main} id="main-content" className={staffWorkspace ? 'workspace-host' : 'shell main'} tabIndex={-1}><Routes>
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
    {!staffWorkspace && <footer><div className="shell"><span><strong>QRegister</strong> · Register. Scan. You're in.</span><span>Times shown in Asia/Manila</span></div></footer>}
  </>
}
