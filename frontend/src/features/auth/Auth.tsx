import axios from 'axios'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router'
import { CalendarDays, ClipboardList, LayoutDashboard, ListOrdered, Menu, ScanLine, ShieldCheck, Users, UserRoundCog } from 'lucide-react'
import { Field, Notice } from '../../components/UI'
import { Brand } from '../../components/SiteHeader'
import { useApi } from '../../hooks/useApi'
import { api, errorMessage, post } from '../../services/api'
import type { StaffAccount } from '../staff/StaffAccounts'

type StaffSession = { username: string; role: 'ORGANIZER' | 'DOOR_STAFF'; displayName?: string }
export const useStaffSession = () => useOutletContext<StaffSession>()
const staffLinks = [
  { path: '/staff', title: 'Overview', icon: LayoutDashboard },
  { path: '/staff/events', title: 'Events', icon: CalendarDays },
  { path: '/staff/attendees', title: 'Attendees', icon: Users },
  { path: '/staff/waitlist', title: 'Waitlist', icon: ListOrdered },
  { path: '/staff/check-in', title: 'Check-in', icon: ScanLine },
  { path: '/staff/accounts', title: 'Staff accounts', icon: UserRoundCog },
  { path: '/staff/audit', title: 'Audit logs', icon: ClipboardList },
]

export function StaffGate() {
  const [session, setSession] = useState<StaffSession | 'signedOut' | 'error'>()
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const workspace = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const organizer = typeof session === 'object' && session.role === 'ORGANIZER'
  const { data: accounts } = useApi<StaffAccount[]>(organizer ? '/staff/accounts' : '')

  useLayoutEffect(() => {
    workspace.current?.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    const controller = new AbortController()
    api.get<StaffSession>('/auth/session', { signal: controller.signal }).then(
      ({ data }) => { if (!controller.signal.aborted) setSession(data) },
      failure => {
        if (!controller.signal.aborted) setSession(failure.response?.status === 401 ? 'signedOut' : 'error')
      },
    )
    const interceptor = api.interceptors.response.use(undefined, failure => {
      if (failure.response?.status === 401) setSession('signedOut')
      return Promise.reject(failure)
    })
    return () => { controller.abort(); api.interceptors.response.eject(interceptor) }
  }, [sessionAttempt])

  async function logout() {
    setBusy(true); setError('')
    try { await post('/auth/logout'); setSession('signedOut') }
    catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  if (!session) return <div className="shell main"><Notice>Checking staff session…</Notice></div>
  if (session === 'error') return <div className="shell main">
    <Notice tone="error">Could not verify your session.</Notice>
    <button type="button" onClick={() => {
      setSession(undefined)
      setSessionAttempt(attempt => attempt + 1)
    }}>Try again</button>
  </div>
  if (session === 'signedOut') return <Navigate to="/staff/sign-in" state={{ from: location.pathname + location.search }} replace />
  const staffPath = location.pathname.replace(/\/$/, '')
  if (!organizer && staffPath !== '/staff/check-in') {
    const blockedPage = staffPath !== '/staff' && !location.state?.afterSignIn ? staffPath : undefined
    return <Navigate to="/staff/check-in" state={{ blockedPage }} replace />
  }
  if (!organizer) return <div className="door-workspace">
    <header className="door-header"><Brand />
      <button className="secondary" disabled={busy} onClick={logout}>Sign out</button>
    </header>
    <div className="door-content">
      {location.state?.blockedPage && <Notice tone="warning">The page you requested requires an Organizer account. You can check in attendees here.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <Outlet context={session} />
    </div>
  </div>

  const activePage = staffLinks.find(item => item.path === location.pathname.replace(/\/$/, ''))
  const displayName = accounts?.find(account => account.username === session.username)?.name ?? session.username
  return <div className="staff-workspace">
    <aside className={'workspace-sidebar' + (menuOpen ? ' menu-open' : '')}>
      <div className="sidebar-heading"><Brand />
        <button type="button" className="secondary workspace-menu" aria-expanded={menuOpen}
          aria-controls="workspace-navigation" onClick={() => setMenuOpen(value => !value)}>
          <Menu size={18} aria-hidden="true" /> Menu
        </button>
      </div>
      <nav id="workspace-navigation" className="workspace-navigation" aria-label="Staff navigation">
        <span className="eyebrow">Workspace</span>
        {staffLinks.map(({ path, title, icon: Icon }) => <NavLink key={path} to={path} end
          onClick={() => setMenuOpen(false)}><Icon size={18} aria-hidden="true" />{title}</NavLink>)}
      </nav>
      <div className="workspace-account"><span className="workspace-avatar" aria-hidden="true">{displayName.slice(0, 2).toUpperCase()}</span>
        <div><strong>{displayName}</strong><span>Organizer</span></div>
        <button type="button" className="secondary" disabled={busy} onClick={logout}>Sign out</button>
      </div>
    </aside>
    <div className="workspace-main" ref={workspace}>
      <header className="workspace-top"><span>Workspace / <strong>{activePage?.title ?? 'Overview'}</strong></span><span>Cebu · Asia/Manila</span></header>
      <div className="workspace-body">
        {error && <Notice tone="error">{error}</Notice>}
        <Outlet context={{ ...session, displayName }} />
      </div>
    </div>
  </div>
}

export function SignIn() {
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError(''); setBusy(true)
    try {
      await post('/auth/login', new URLSearchParams({
        username: String(form.get('username')).trim(), password: String(form.get('password')),
      }))
      const from = location.state?.from
      navigate(typeof from === 'string' && /^\/staff\/(attendees|events|waitlist|check-in|accounts|audit)(\?|$)/.test(from)
        ? from : '/staff', { replace: true, state: { afterSignIn: true } })
    } catch (failure) {
      setError(axios.isAxiosError(failure) && failure.response?.status === 401
        ? 'Invalid username or password' : errorMessage(failure))
    } finally { setBusy(false) }
  }
  return <div className="staff-sign-in">
    <section className="hero sign-in-hero">
      <div className="eyebrow">Staff workspace</div>
      <h1>Make every <span>arrival count.</span></h1>
      <p>Manage events and keep the entrance moving with QRegister.</p>
      <span className="staff-access"><ShieldCheck size={18} aria-hidden="true" /> Authorized staff access</span>
    </section>
    <section className="card sign-in-card" aria-labelledby="staff-sign-in-title">
    <h2 id="staff-sign-in-title">Welcome back.</h2><p>Sign in to your staff workspace.</p>
    <form onSubmit={submit}>
      <Field id="username" name="username" label="Username" autoComplete="username" required />
      <Field id="password" name="password" label="Password" type="password" autoComplete="current-password" required />
      {error && <Notice tone="error">{error}</Notice>}
      <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </section></div>
}
