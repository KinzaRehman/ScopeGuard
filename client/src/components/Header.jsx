import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'

const links = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/contract', label: 'Contract' },
  { to: '/invoices', label: 'Invoices' },
  { to: '/review', label: 'Review' },
  { to: '/reports', label: 'Reports' },
  { to: '/simulator', label: 'Simulator' },
  { to: '/forecasts', label: 'Forecasts' },
  { to: '/privacy', label: 'Privacy' },
]

const ROLE_LABELS = {
  'org-admin': 'Org Admin',
  'finance-lead': 'Finance Lead',
  pm: 'Project Manager',
  legal: 'Legal Reviewer',
  viewer: 'Viewer / Auditor',
  external: 'External Counterparty',
}

export default function Header() {
  const { user, isSignedIn, isAdmin, logout } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await logout()
    navigate('/signin')
  }

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand" aria-label="ScopeGuard home">
          <span className="brand-mark" aria-hidden="true">SG</span>
          <span>ScopeGuard</span>
        </Link>
        <nav aria-label="Main navigation">
          <ul className="nav-list">
            {isSignedIn && links.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                  {({ isActive }) => (
                    <span aria-current={isActive ? 'page' : undefined}>{l.label}</span>
                  )}
                </NavLink>
              </li>
            ))}
            {!isSignedIn && (
              <li>
                <NavLink to="/privacy" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>Privacy</NavLink>
              </li>
            )}
            {isSignedIn && isAdmin && (
              <li>
                <NavLink to="/audit" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>Audit log</NavLink>
              </li>
            )}
            {isSignedIn ? (
              <li>
                <button type="button" className="btn btn-text nav-signout" onClick={handleSignOut}>Sign out</button>
              </li>
            ) : (
              <li>
                <NavLink to="/signin" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>Sign in</NavLink>
              </li>
            )}
          </ul>
        </nav>
      </div>
      {isSignedIn && user ? (
        <div className="container user-bar" role="status">
          <p>
            Signed in as <strong>{user.name}</strong> ({user.email}): {user.orgName} · {ROLE_LABELS[user.role] || user.role}
            {user.teams && user.teams.length ? ` · Teams: ${user.teams.join(', ')}` : ''}
          </p>
        </div>
      ) : null}
    </header>
  )
}
