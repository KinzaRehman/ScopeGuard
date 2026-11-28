import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Seo from '../components/Seo.jsx'
import KpiCard from '../components/KpiCard.jsx'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { api, loadWithFallback, demoFlagsFor, demoKpisFor } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { demoFlags, demoKpis } from '../lib/demoFallback.js'
import { formatAmount, formatUSD } from '../lib/format.js'

export default function Dashboard() {
  const { user, amountsRedacted } = useAuth()
  const navigate = useNavigate()
  const [kpis, setKpis] = useState(null)
  const [flags, setFlags] = useState([])
  const [isFallback, setIsFallback] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [k, f] = await Promise.all([
        loadWithFallback(() => api.getKpis(), demoKpisFor(user)),
        loadWithFallback(() => api.getFlags(), demoFlagsFor(user))
      ])
      setKpis(k.data)
      setFlags(Array.isArray(f.data) ? f.data : demoFlagsFor(user))
      setIsFallback(k.isFallback || f.isFallback)
      if (k.isFallback && f.isFallback) setError(k.error || f.error)
    } catch (err) {
      if (err && err.status === 401) { navigate('/signin', { replace: true }); return }
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [user, navigate])

  useEffect(() => { load() }, [load])

  if (loading) return (<><Seo title="Dashboard" description="ScopeGuard dashboard: SLA, milestones, spend, flags, and total at risk for the Northside Agency and Bright Retail contract." /><h1 tabIndex={-1}>Dashboard</h1><Loading label="Loading dashboard" /></>)
  if (!kpis) return (<><Seo title="Dashboard" description="ScopeGuard dashboard." /><h1 tabIndex={-1}>Dashboard</h1><EmptyState title="No dashboard data" message="No KPI data is available right now." /></>)

  const resolved = flags.filter((f) => f.status && f.status !== 'open').length
  const open = flags.filter((f) => !f.status || f.status === 'open').length
  const recovered = kpis.recovered ?? 3600
  const atRisk = kpis.stillAtRisk ?? kpis.totalAtRisk ?? 12400

  return (
    <div>
      <Seo title="Dashboard" description="ScopeGuard dashboard: SLA, milestones, spend, flags, and total at risk for the Northside Agency and Bright Retail contract." />
      <nav className="breadcrumbs" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li aria-current="page">Dashboard</li></ol></nav>
      <h1 tabIndex={-1}>Dashboard</h1>
      <p className="lead">Northside Agency and Bright Retail, 12-month marketing SOW, January to December 2026. Invoices checked: January to May 2026.</p>
      {amountsRedacted ? (
        <div className="demo-banner" role="status"><p><strong>Amounts hidden for your role:</strong> as a {user?.role === 'external' ? 'External Counterparty' : 'Viewer / Auditor'} you see dollar amounts as ranges, not exact figures. SLA, milestones, and flag counts are shown exactly.</p></div>
      ) : null}
      {isFallback ? (
        <div className="demo-banner" role="status"><p><strong>Demo data:</strong> the server could not be reached, so this page is showing the bundled demo data. Figures are the same demo figures, not live data.</p>{error ? <p><button type="button" className="btn btn-secondary" onClick={load}>Retry</button></p> : null}</div>
      ) : null}
      {isFallback && error ? <ErrorState message="The API is unreachable, so the demo is showing bundled demo data below." onRetry={load} /> : null}

      <div className="kpi-grid">
        <KpiCard label="SLA: deliverables on time" value={`${kpis.sla ?? 94}%`} detail={`${kpis.slaOnTime ?? 47} of ${kpis.slaTotal ?? 50} on time, target ${kpis.slaTarget ?? 95}%`} tone="warn" />
        <KpiCard label="Milestones hit" value={`${kpis.milestonesHit ?? 9} of ${kpis.milestonesTotal ?? 10}`} detail="Milestones accepted, January to May 2026" />
        <KpiCard label="Spend vs expected" value={`${kpis.spendPct ?? 117}%`} detail={`${formatAmount(kpis.billed, kpis.billedRange)} billed vs ${formatAmount(kpis.expected, kpis.expectedRange)} expected`} tone="warn" />
        <KpiCard label="Total at risk" value={formatAmount(kpis.totalAtRisk, kpis.totalAtRiskRange)} detail={`${formatAmount(kpis.gap, kpis.gapRange)} total gap, ${formatAmount(3600, '$1,000–$5,000')} of it an agreed exception`} tone="warn" />
        <KpiCard label="Flags" value={`${flags.length || 3} found, ${resolved || 1} resolved`} detail={`${open || 2} still awaiting human action`} />
        <KpiCard label="Recovered vs still at risk" value={`${formatAmount(recovered, kpis.recoveredRange)} recovered`} detail={`${formatAmount(atRisk, kpis.stillAtRiskRange || kpis.totalAtRiskRange)} still at risk`} tone="ok" />
      </div>

      <section aria-labelledby="health-heading">
        <h2 id="health-heading">Relationship health</h2>
        <div className="card">
          <p>SLA is below target at 94% against a 95% target, and spend is running at 117% of expected. Two flags are still open, worth {formatAmount(atRisk, kpis.stillAtRiskRange || kpis.totalAtRiskRange)}. One flag was resolved instantly by a team note, which saved {formatAmount(3600, '$1,000–$5,000')} of dispute time.</p>
          <p><Link to="/review">Review the open flags</Link> or <Link to="/simulator">model renew, renegotiate, or switch</Link>.</p>
        </div>
      </section>
    </div>
  )
}
