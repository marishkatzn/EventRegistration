import axios from 'axios'
import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router'
import { Field, Notice } from '../../components/UI'
import { api, errorMessage, post } from '../../services/api'

type StaffSession = { username: string; role: 'ORGANIZER' | 'DOOR_STAFF' }
export const useStaffSession = () => useOutletContext<StaffSession>()

export function StaffGate() {
  const [session, setSession] = useState<StaffSession | 'signedOut' | 'error'>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const location = useLocation()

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
  }, [])

  async function logout() {
    setBusy(true); setError('')
    try { await post('/auth/logout'); setSession('signedOut') }
    catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  if (!session) return <Notice>Checking staff session…</Notice>
  if (session === 'error') return <Notice tone="error">Could not verify your session. Refresh to try again.</Notice>
  if (session === 'signedOut') return <Navigate to="/staff/sign-in" state={{ from: location.pathname + location.search }} replace />
  const organizer = session.role === 'ORGANIZER'
  const checkIn = location.pathname.replace(/\/$/, '') === '/staff/check-in'
  if (!organizer && !checkIn) {
    return <Navigate to="/staff/check-in" state={{ denied: location.pathname !== '/staff' }} replace />
  }
  return <>
    <nav className="staff-nav" aria-label="Staff navigation">
      {organizer && <>
        <NavLink to="/staff" end>Dashboard</NavLink><NavLink to="/staff/events">Events</NavLink>
        <NavLink to="/staff/attendees">Attendees</NavLink><NavLink to="/staff/waitlist">Waitlist</NavLink>
      </>}
      <NavLink to="/staff/check-in">Check-in</NavLink>
      {organizer && <><NavLink to="/staff/accounts">Staff management</NavLink><NavLink to="/staff/audit">Audit logs</NavLink></>}
      <button className="secondary" disabled={busy} onClick={logout}>Sign out</button>
    </nav>
    {location.state?.denied && <Notice tone="error">Access denied. This page requires an Organizer account.</Notice>}
    {error && <Notice tone="error">{error}</Notice>}
    <Outlet context={session} />
  </>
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
        ? from : '/staff', { replace: true })
    } catch (failure) {
      setError(axios.isAxiosError(failure) && failure.response?.status === 401
        ? 'Invalid username or password' : errorMessage(failure))
    } finally { setBusy(false) }
  }
  return <div className="narrow"><h1>Staff sign-in</h1><section className="card">
    <form onSubmit={submit}>
      <Field id="username" name="username" label="Username" autoComplete="username" required />
      <Field id="password" name="password" label="Password" type="password" autoComplete="current-password" required />
      {error && <Notice tone="error">{error}</Notice>}
      <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </section></div>
}
