import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Seo from '../components/Seo.jsx'
import Loading from '../components/Loading.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { api } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { formatAmount, formatUSD } from '../lib/format.js'

const OBJECTS = [
  { id: 'flag', label: 'Flags' },
  { id: 'invoice', label: 'Invoices' },
  { id: 'invoiceLine', label: 'Invoice lines' },
  { id: 'contract', label: 'Contract' },
  { id: 'teamNote', label: 'Team notes' },
  { id: 'milestone', label: 'Milestones' },
  { id: 'vendor', label: 'Vendor / Deal' },
  { id: 'reviewAction', label: 'Review actions' },
  { id: 'kpi', label: 'KPIs by month' },
]

const FIELD_LABELS = {
  id: 'ID', type: 'Type', title: 'Title', invoiceId: 'Invoice', invoiceLine: 'Line',
  clause: 'Clause', billedAmount: 'Billed', expectedAmount: 'Expected', amountAtRisk: 'At risk',
  status: 'Status', confidence: 'Confidence', suggestedAction: 'Suggested action',
  date: 'Date', month: 'Month', seller: 'Seller', buyer: 'Buyer', billed: 'Billed',
  expected: 'Expected', gap: 'Gap', spendPct: 'Spend vs expected', lines: 'Lines',
  flagCount: 'Flags', description: 'Description', quantity: 'Qty', unit: 'Unit',
  unitPrice: 'Unit price', lineTotal: 'Line total', flagId: 'Flag',
  termStart: 'Term start', termEnd: 'Term end', totalValue: 'Total value',
  monthlyRetainer: 'Monthly retainer', renewalProposal: 'Renewal proposal',
  renewalGap: 'Renewal gap', terminationPenalty: 'Termination penalty',
  slaTargetPct: 'SLA target', rateCapPct: 'Rate cap', renewalDate: 'Renews',
  noticeBy: 'Notice by', author: 'Author', orgId: 'Org', visibility: 'Visibility',
  text: 'Note', vendor: 'Vendor', deal: 'Deal', invoices: 'Invoices', flags: 'Flags',
  totalBilled: 'Total billed', totalExpected: 'Total expected', flaggedAmount: 'Flagged',
  totalAtRisk: 'Total at risk', atRiskPctOfBilled: 'At risk % of billed',
  flaggedPctOfBilled: 'Flagged % of billed', action: 'Action', userId: 'User',
  createdAt: 'When', amount: 'Amount', slaPct: 'SLA', milestonesDone: 'Milestones done',
  milestonesTotal: 'Milestones total',
}

const MONEY_KEYS = new Set([
  'billedAmount', 'expectedAmount', 'amountAtRisk', 'billed', 'expected', 'gap',
  'unitPrice', 'lineTotal', 'totalValue', 'monthlyRetainer', 'renewalProposal',
  'renewalGap', 'terminationPenalty', 'totalBilled', 'totalExpected',
  'flaggedAmount', 'totalAtRisk', 'amount',
])

function cellValue(row, key) {
  const value = row[key]
  if (value === null || value === undefined) return row[`${key}Range`] || '—'
  if (MONEY_KEYS.has(key)) return formatUSD(value)
  if (key === 'spendPct' || key === 'slaPct' || key === 'atRiskPctOfBilled' || key === 'flaggedPctOfBilled') {
    return value === null ? '—' : `${value}%`
  }
  return String(value)
}

export default function Reports() {
  const { user, amountsRedacted } = useAuth()
  const [catalogue, setCatalogue] = useState([])
  const [selected, setSelected] = useState('')
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // Custom view builder state
  const [builderObject, setBuilderObject] = useState('flag')
  const [savedViews, setSavedViews] = useState([])
  const [viewName, setViewName] = useState('')
  const [viewScope, setViewScope] = useState('private')
  const [filterField, setFilterField] = useState('amountAtRisk')
  const [filterOperator, setFilterOperator] = useState('greater-than')
  const [filterValue, setFilterValue] = useState('1000')
  const [saveMessage, setSaveMessage] = useState('')

  useEffect(() => {
    api.listReports().then(setCatalogue).catch(() => setCatalogue([]))
  }, [])

  useEffect(() => {
    api.listViews(builderObject).then(setSavedViews).catch(() => setSavedViews([]))
  }, [builderObject])

  async function runCanned(reportId) {
    setSelected(reportId)
    setLoading(true)
    setError('')
    try {
      setReport(await api.runReport(reportId))
    } catch (e) {
      setError(e.message || 'Could not run that report.')
      setReport(null)
    } finally {
      setLoading(false)
    }
  }

  async function runSaved(viewId) {
    setSelected(viewId)
    setLoading(true)
    setError('')
    try {
      setReport(await api.runView(viewId))
    } catch (e) {
      setError(e.message || 'Could not run that view.')
      setReport(null)
    } finally {
      setLoading(false)
    }
  }

  async function saveCustomView(e) {
    e.preventDefault()
    setSaveMessage('')
    setError('')
    const numericValue = Number(filterValue)
    try {
      const saved = await api.saveView({
        name: viewName || 'Untitled view',
        object: builderObject,
        scope: viewScope,
        filters: filterValue === '' ? [] : [{ field: filterField, operator: filterOperator, value: Number.isFinite(numericValue) && filterValue.trim() !== '' ? numericValue : filterValue }],
        columns: [],
        sort: null,
        groupBy: null,
      })
      setSavedViews((v) => [...v, saved])
      setSaveMessage(`Saved “${saved.name}”. Pick it below to run it.`)
      setViewName('')
    } catch (err) {
      setError(err.message || 'Could not save that view.')
    }
  }

  const totals = report?.totals || {}
  const moneyTotal = (key) => (report?.amountRedacted ? (totals[`${key}Range`] || 'Amount hidden') : (totals[key] === undefined || totals[key] === null ? '—' : formatUSD(totals[key])))

  return (
    <div>
      <Seo title="Reports" description="Salesforce-style reports for ScopeGuard: pick an object and a view, and see every row with its dollar, risk, and time impact." />
      <nav className="breadcrumbs" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li aria-current="page">Reports</li></ol></nav>
      <h1 tabIndex={-1}>Reports</h1>
      <p className="lead">Pick a report, or build your own view. Every report shows impact: dollars at risk or recovered, risk level, and time. Totals are sums of the rows shown, so they always match.</p>
      {amountsRedacted ? (
        <div className="demo-banner" role="status"><p><strong>Amounts hidden for your role:</strong> dollar figures are shown as ranges, not exact amounts. Counts, statuses, and percentages stay exact.</p></div>
      ) : null}
      {error ? <div className="demo-banner" role="alert"><p>{error}</p></div> : null}

      <section aria-labelledby="canned-heading">
        <h2 id="canned-heading">Canned reports</h2>
        <ul>
          {catalogue.map((r) => (
            <li key={r.id}>
              <button type="button" className="btn btn-text" onClick={() => runCanned(r.id)} aria-pressed={selected === r.id}>
                {r.title}
              </button>{' '}
              <span className="muted">{r.description}</span>
            </li>
          ))}
        </ul>
      </section>

      {loading ? <Loading label="Running report" /> : null}

      {report ? (
        <section aria-labelledby="report-heading" aria-live="polite">
          <h2 id="report-heading">{report.title}</h2>
          <p>{report.summary}</p>
          <div className="kpi-grid">
            <article className="kpi-card"><p className="kpi-label">Rows shown</p><p className="kpi-value">{totals.rowsShown ?? report.rows?.length ?? 0}</p></article>
            {totals.totalBilled !== undefined ? <article className="kpi-card"><p className="kpi-label">Total billed</p><p className="kpi-value">{moneyTotal('totalBilled')}</p></article> : null}
            {totals.totalExpected !== undefined ? <article className="kpi-card"><p className="kpi-label">Total expected</p><p className="kpi-value">{moneyTotal('totalExpected')}</p></article> : null}
            {totals.totalGap !== undefined ? <article className="kpi-card"><p className="kpi-label">Total gap</p><p className="kpi-value">{moneyTotal('totalGap')}</p></article> : null}
            {totals.totalFlagged !== undefined ? <article className="kpi-card"><p className="kpi-label">Total flagged</p><p className="kpi-value">{moneyTotal('totalFlagged')}</p></article> : null}
            {totals.totalAtRisk !== undefined ? <article className="kpi-card"><p className="kpi-label">Still at risk</p><p className="kpi-value">{moneyTotal('totalAtRisk')}</p></article> : null}
            {totals.totalRecovered !== undefined ? <article className="kpi-card"><p className="kpi-label">Recovered</p><p className="kpi-value">{moneyTotal('totalRecovered')}</p></article> : null}
            {totals.totalAgreedException !== undefined ? <article className="kpi-card"><p className="kpi-label">Agreed exception</p><p className="kpi-value">{moneyTotal('totalAgreedException')}</p></article> : null}
            {totals.slaPct !== undefined && totals.slaPct !== null ? <article className="kpi-card"><p className="kpi-label">SLA</p><p className="kpi-value">{totals.slaPct}%</p><p className="kpi-detail">Target {totals.slaTargetPct}% · {totals.slaOnTime} of {totals.slaTotal} on time</p></article> : null}
            {totals.milestonesDone !== undefined && totals.milestonesDone !== null ? <article className="kpi-card"><p className="kpi-label">Milestones</p><p className="kpi-value">{totals.milestonesDone} of {totals.milestonesTotal}</p></article> : null}
          </div>
          {report.rows && report.rows.length ? (
            <table>
              <caption>{report.title}: {report.rows.length} rows</caption>
              <thead><tr>{(report.columns || Object.keys(report.rows[0])).map((c) => (<th key={c} scope="col">{FIELD_LABELS[c] || c}</th>))}</tr></thead>
              <tbody>
                {report.rows.map((row, i) => (
                  <tr key={row.id || row.flagId || i}>
                    {(report.columns || Object.keys(row)).map((c) => (<td key={c}>{cellValue(row, c)}</td>))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState title="No rows match this view" message="Try a different view, or clear the filters in the view builder below." />
          )}
          {report.groups ? report.groups.map((g) => (
            <p key={g.key} className="muted">
              {g.key}: {g.rows.length} row{g.rows.length === 1 ? '' : 's'}
              {g.subtotals?.totalAtRisk !== undefined ? `, ${formatAmount(g.subtotals.totalAtRisk, g.subtotals.totalAtRiskRange)} at risk` : ''}
              {g.subtotals?.totalFlagged !== undefined ? `, ${formatAmount(g.subtotals.totalFlagged, g.subtotals.totalFlaggedRange)} flagged` : ''}
            </p>
          )) : null}
        </section>
      ) : null}

      <section aria-labelledby="builder-heading">
        <h2 id="builder-heading">Build a custom view</h2>
        <p className="muted">One object, one filter, sorted as saved. Saved views are private to you unless you share them inside {user?.orgName || 'your org'}.</p>
        <form onSubmit={saveCustomView}>
          <div>
            <label htmlFor="builder-object">Object</label>
            <select id="builder-object" value={builderObject} onChange={(e) => setBuilderObject(e.target.value)}>
              {OBJECTS.map((o) => (<option key={o.id} value={o.id}>{o.label}</option>))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-field">Filter field</label>
            <select id="filter-field" value={filterField} onChange={(e) => setFilterField(e.target.value)}>
              {['amountAtRisk', 'billedAmount', 'status', 'type', 'clause', 'billed', 'gap'].map((f) => (
                <option key={f} value={f}>{FIELD_LABELS[f] || f}</option>
              ))}
            </select>
            <label htmlFor="filter-operator">Operator</label>
            <select id="filter-operator" value={filterOperator} onChange={(e) => setFilterOperator(e.target.value)}>
              <option value="greater-than">greater than</option>
              <option value="less-than">less than</option>
              <option value="equals">equals</option>
              <option value="contains">contains</option>
              <option value="is-open">is open</option>
              <option value="is-resolved">is resolved</option>
            </select>
            <label htmlFor="filter-value">Value</label>
            <input id="filter-value" value={filterValue} onChange={(e) => setFilterValue(e.target.value)} />
          </div>
          <div>
            <label htmlFor="view-name">View name</label>
            <input id="view-name" value={viewName} onChange={(e) => setViewName(e.target.value)} placeholder="At risk over $1,000" />
            <label htmlFor="view-scope">Share with</label>
            <select id="view-scope" value={viewScope} onChange={(e) => setViewScope(e.target.value)}>
              <option value="private">Only me</option>
              <option value="org">My org</option>
              <option value="deal">Both deal parties</option>
            </select>
          </div>
          <button type="submit" className="btn">Save view</button>
          {saveMessage ? <p role="status">{saveMessage}</p> : null}
        </form>
        {savedViews.length ? (
          <div>
            <h3>Saved views for {OBJECTS.find((o) => o.id === builderObject)?.label}</h3>
            <ul>
              {savedViews.map((v) => (
                <li key={v.viewId}>
                  <button type="button" className="btn btn-text" onClick={() => runSaved(v.viewId)} aria-pressed={selected === v.viewId}>
                    {v.name}
                  </button>{' '}
                  <span className="muted">{v.scope}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  )
}
