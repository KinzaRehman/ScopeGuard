import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Seo from '../components/Seo.jsx'
import FlagCard from '../components/FlagCard.jsx'
import FlagComments from '../components/FlagComments.jsx'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { api, loadWithFallback, demoFlagsFor } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { demoFlags, disputeEmailForFlag } from '../lib/demoFallback.js'
import { formatAmount } from '../lib/format.js'

const actionLabels = { approve: 'approved', dispute: 'disputed', adjust: 'adjusted', 'agreed-exception': 'marked as an agreed exception' }

export default function Review() {
  const { user, canDoMoneyAction, amountsRedacted } = useAuth()
  const navigate = useNavigate()
  const [flags, setFlags] = useState([])
  const [isFallback, setIsFallback] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null)
  const [announce, setAnnounce] = useState('')
  const [draftOpen, setDraftOpen] = useState({})
  const [drafts, setDrafts] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await loadWithFallback(() => api.getFlags(), demoFlagsFor(user))
      setFlags(Array.isArray(result.data) ? result.data : demoFlagsFor(user))
      setIsFallback(result.isFallback)
      if (result.isFallback) setError(result.error)
    } catch (err) {
      if (err && err.status === 401) { navigate('/signin', { replace: true }); return }
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [user, navigate])

  useEffect(() => { load() }, [load])

  async function handleReview(flag, action) {
    const key = `${flag.id}:${action}`
    setBusy(key)
    setAnnounce('')
    const apply = (updated) => {
      setFlags((prev) => prev.map((f) => (f.id === flag.id ? { ...f, ...(updated && updated.flag ? updated.flag : {}), status: action === 'agreed-exception' ? 'agreed-exception' : action } : f)))
    }
    if (isFallback) {
      apply(null)
      setAnnounce(`${flag.id} ${actionLabels[action] || action}. Demo mode: the server is unreachable, so this change is shown locally only and was not saved.`)
      setBusy(null)
      return
    }
    try {
      const updated = await api.reviewFlag(flag.id, action)
      apply(updated && typeof updated === 'object' ? updated : null)
      setAnnounce(`${flag.id} ${actionLabels[action] || action}.`)
    } catch (err) {
      if (err && err.status === 403) {
        setAnnounce(`${flag.id} could not be saved: your role does not allow money actions.`)
      } else {
        apply(null)
        setAnnounce(`${flag.id} could not be saved (${err.message || 'server error'}), so the change is shown locally only.`)
      }
    } finally {
      setBusy(null)
    }
  }

  async function toggleDraft(flag) {
    const open = !draftOpen[flag.id]
    setDraftOpen((prev) => ({ ...prev, [flag.id]: open }))
    if (!open || drafts[flag.id]) return
    if (isFallback) {
      setDrafts((prev) => ({ ...prev, [flag.id]: disputeEmailForFlag(flag) }))
      return
    }
    try {
      const data = await api.explain(flag.id)
      const text = typeof data === 'string' ? data : data?.draftEmail || data?.disputeEmail || data?.email || data?.explanation || disputeEmailForFlag(flag)
      setDrafts((prev) => ({ ...prev, [flag.id]: text }))
    } catch {
      setDrafts((prev) => ({ ...prev, [flag.id]: disputeEmailForFlag(flag) }))
    }
  }

  if (loading) return (<><Seo title="Review flags" description="Review the 3 flagged invoice lines: approve, dispute, adjust, or mark as an agreed exception." /><h1 tabIndex={-1}>Review flags</h1><Loading label="Loading flags" /></>)
  if (flags.length === 0) return (<><Seo title="Review flags" description="Review flagged invoice lines." /><h1 tabIndex={-1}>Review flags</h1><EmptyState title="No flags" message="No invoice lines have been flagged yet." /></>)

  const openFlags = flags.filter((f) => !f.status || f.status === 'open')
  const atRisk = openFlags.reduce((s, f) => s + Number(f.amountAtRisk ?? f.amount ?? 0), 0)
  const atRiskRange = openFlags.length ? openFlags.map((f) => f.amountAtRiskRange).filter(Boolean)[0] : null
  const openCount = openFlags.length

  return (
    <div>
      <Seo title="Review flags" description="Review the 3 flagged invoice lines: approve, dispute, adjust, or mark as an agreed exception." />
      <nav className="breadcrumbs" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li aria-current="page">Review</li></ol></nav>
      <h1 tabIndex={-1}>Review flags</h1>
      <p className="lead">{flags.length} flags found. {openCount} still open, with {amountsRedacted ? `${atRiskRange || 'amounts hidden'} at risk for your role` : `${formatAmount(atRisk)} at risk`}. Each flag shows the clause, the invoice line, and the exact math, so a human can decide.</p>
      {!canDoMoneyAction ? (
        <div className="demo-banner" role="status"><p><strong>Read-only for your role:</strong> only a Finance Lead or Org Admin can approve, dispute, or adjust a flag. You can comment on flags below instead.</p></div>
      ) : null}
      {isFallback ? (
        <div className="demo-banner" role="status"><p><strong>Demo data:</strong> the server could not be reached, so this page is showing the bundled demo data. Review actions update the screen only and are not saved.</p></div>
      ) : null}
      {isFallback && error ? <ErrorState message="The API is unreachable, so the demo is showing bundled demo data below." onRetry={load} /> : null}
      <div className="announce" aria-live="polite" role="status">{announce}</div>
      {flags.map((flag) => (
        <div key={flag.id}>
          <FlagCard
            flag={flag}
            onReview={handleReview}
            canAct={canDoMoneyAction}
            busyAction={busy && busy.startsWith(`${flag.id}:`) ? busy.split(':')[1] : null}
            showDraft={!!draftOpen[flag.id]}
            draftText={drafts[flag.id]}
            onToggleDraft={toggleDraft}
          />
          <FlagComments flagId={flag.id} />
        </div>
      ))}
    </div>
  )
}
