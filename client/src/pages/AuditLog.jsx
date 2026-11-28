import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Seo from '../components/Seo.jsx'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { useAuth } from '../lib/auth.jsx'
import { api, ApiError } from '../lib/api.js'

// Org Admin only. Shows who signed in, who viewed the contract, and who
// actioned a flag, for the admin's own organisation only.
export default function AuditLog() {
  const { user, isAdmin } = useAuth()
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.getAuditLog()
      setEntries(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (!isAdmin) return <Navigate to="/dashboard" replace />

  if (loading) return (<><Seo title="Audit log" description="Audit log for your organisation." /><h1 tabIndex={-1}>Audit log</h1><Loading label="Loading audit log" /></>)
  if (error) return (<><Seo title="Audit log" description="Audit log for your organisation." /><h1 tabIndex={-1}>Audit log</h1><ErrorState message={error instanceof ApiError ? error.message : 'Could not load the audit log.'} onRetry={load} /></>)
  if (entries.length === 0) return (<><Seo title="Audit log" description="Audit log for your organisation." /><h1 tabIndex={-1}>Audit log</h1><EmptyState title="No audit entries yet" message="Sign-ins, contract views, and flag actions will appear here." /></>)

  return (
    <div>
      <Seo title="Audit log" description="Audit log for your organisation." />
      <nav className="breadcrumbs" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li aria-current="page">Audit log</li></ol></nav>
      <h1 tabIndex={-1}>Audit log</h1>
      <p className="lead">Who did what, and when, for {user?.orgName}. Only Org Admins can see this page, and only for their own organisation.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">Target</th><th scope="col">Detail</th></tr>
          </thead>
          <tbody>
            {entries.map((e, i) => (
              <tr key={e.id || i}>
                <td>{e.createdAt ? new Date(e.createdAt).toLocaleString() : ''}</td>
                <td>{e.actorEmail || e.userId || '-'}</td>
                <td>{e.action}</td>
                <td>{e.target || '-'}</td>
                <td>{e.detail || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
