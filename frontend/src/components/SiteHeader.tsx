import { Link, NavLink } from 'react-router'

export function Brand() {
  return <Link to="/" className="brand">
        <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
          <rect width="40" height="40" rx="9" fill="var(--accent)" />
          <g fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="7" y="7" width="10" height="10" rx="1" />
            <rect x="23" y="7" width="10" height="10" rx="1" />
            <rect x="7" y="23" width="10" height="10" rx="1" />
            <path d="m22 28 4 4 8-10" strokeWidth="3" />
          </g>
          <path fill="currentColor" d="M10 10h4v4h-4zm16 0h4v4h-4zM10 26h4v4h-4z" />
        </svg>
        <span>QRegister<b>.</b></span>
  </Link>
}

export function SiteHeader() {
  return <header className="site-header">
    <div className="shell header-inner">
      <Brand />
      <nav className="public-nav" aria-label="Public navigation">
        <NavLink className="button secondary" to="/" end>Browse events</NavLink>
        <NavLink className="button secondary" to="/tickets" reloadDocument>Find Ticket</NavLink>
        <NavLink className="button dark-button" to="/staff/sign-in" reloadDocument>Staff Login</NavLink>
      </nav>
    </div>
  </header>
}
