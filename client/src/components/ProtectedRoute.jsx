import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import Seo from './Seo.jsx'
import Loading from './Loading.jsx'

// Protects a route: signed-in users only. A 401 from the API also sends
// users here, so protected pages never show deal data to a signed-out user.
export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return (<><h1 tabIndex={-1}>Loading</h1><Loading label="Checking your sign-in" /></>)
  if (!user) return <Navigate to="/signin" replace state={{ from: location.pathname }} />
  return children
}

// Shown when a signed-in user hits something their role does not allow
// (for example, the audit log as a Finance Lead).
export function AccessDenied({ message }) {
  return (
    <div>
      <Seo title="Access denied" description="You do not have access to this page." />
      <h1 tabIndex={-1}>Access denied</h1>
      <div className="card" role="alert">
        <p>{message || 'You do not have access to this page. Your role does not allow it.'}</p>
        <p>If you think this is wrong, ask your Org Admin to check your role and team.</p>
      </div>
    </div>
  )
}

export default ProtectedRoute
