import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Seo from '../components/Seo.jsx'
import { useAuth } from '../lib/auth.jsx'
import { ApiError } from '../lib/api.js'

// Demo accounts, demo-only. All use the same demo password. These are
// fictional accounts for the hackathon demo, never real credentials.
const DEMO_ACCOUNTS = [
  { email: 'admin@bright.demo', label: 'Bright Retail: Org Admin' },
  { email: 'finance@bright.demo', label: 'Bright Retail: Finance Lead' },
  { email: 'pm@bright.demo', label: 'Bright Retail: Project Manager' },
  { email: 'legal@bright.demo', label: 'Bright Retail: Legal Reviewer' },
  { email: 'viewer@bright.demo', label: 'Bright Retail: Viewer (amounts hidden)' },
  { email: 'admin@northside.demo', label: 'Northside Agency: Org Admin' },
  { email: 'finance@northside.demo', label: 'Northside Agency: Finance Lead' },
  { email: 'counterparty@northside.demo', label: 'Northside Agency: External Counterparty' },
  { email: 'viewer@other.demo', label: 'Other Corp: Viewer (no deals)' },
]

export default function SignIn() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('finance@bright.demo')
  const [password, setPassword] = useState('Demo1234!')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const errorRef = useRef(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(email.trim(), password)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (err) {
      const message = err instanceof ApiError && err.status === 429
        ? 'Too many failed sign-ins. This account is locked for 15 minutes.'
        : 'Sign-in failed. Check your email and password and try again.'
      setError(message)
      setBusy(false)
      if (errorRef.current) errorRef.current.focus()
    }
  }

  function fillAccount(accountEmail) {
    setEmail(accountEmail)
    setPassword('Demo1234!')
    setError('')
  }

  return (
    <div>
      <Seo title="Sign in" description="Sign in to ScopeGuard to see the deals your organisation is a party to." />
      <h1 tabIndex={-1}>Sign in</h1>
      <p className="lead">Sign in to see the deals your organisation is a party to. Each organisation only sees its own deals, and each role only sees what it needs.</p>

      {error ? (
        <div className="card" role="alert" tabIndex={-1} ref={errorRef}>
          <p><strong>{error}</strong></p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} aria-describedby="signin-help">
        <p id="signin-help" className="muted">Your password is never shown on screen and is never stored in plain text.</p>
        <div>
          <label htmlFor="signin-email">Email</label>
          <input id="signin-email" name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="signin-password">Password</label>
          <input id="signin-password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <p><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button></p>
      </form>

      <section aria-labelledby="demo-accounts-heading">
        <h2 id="demo-accounts-heading">Demo accounts</h2>
        <p>Demo only, for the hackathon. Pick an account to fill in the form, then sign in. Every demo account uses the password <code>Demo1234!</code>.</p>
        <ul className="note-list">
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a.email}>
              <button type="button" className="btn btn-text" onClick={() => fillAccount(a.email)}>
                {a.label}: {a.email}
              </button>
            </li>
          ))}
        </ul>
        <p className="muted">Try <code>viewer@other.demo</code> to see tenant isolation: that organisation is not a party to any deal, so it sees nothing. Try <code>viewer@bright.demo</code> to see dollar amounts hidden.</p>
        <p><Link to="/privacy">How ScopeGuard handles your data</Link></p>
      </section>
    </div>
  )
}
