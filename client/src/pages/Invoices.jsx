import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Seo from '../components/Seo.jsx'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { api, loadWithFallback } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { demoInvoices } from '../lib/demoFallback.js'
import { formatAmount, formatUSD, amountRange } from '../lib/format.js'

// The API returns invoices with nested lines; the bundled fallback is flat
// rows. Flatten both into rows so the table works either way.
function flattenInvoices(list) {
  const rows = []
  for (const inv of list || []) {
    if (Array.isArray(inv.lines)) {
      for (const line of inv.lines) {
        rows.push({
          invoiceId: inv.invoiceId, date: inv.date, seller: inv.seller, buyer: inv.buyer,
          lineItem: line.description, quantity: line.quantity, unit: line.unit,
          unitPrice: line.unitPrice, unitPriceRange: line.unitPriceRange,
          lineTotal: line.lineTotal, lineTotalRange: line.lineTotalRange,
          clause: line.clause, status: line.status,
          flagId: line.flagId || null,
          amountRedacted: inv.amountRedacted || line.amountRedacted || false,
        })
      }
    } else {
      rows.push(inv)
    }
  }
  return rows
}

export default function Invoices() {
  const { user, amountsRedacted } = useAuth()
  const navigate = useNavigate()
  const [invoices, setInvoices] = useState([])
  const [kpis, setKpis] = useState(null)
  const [isFallback, setIsFallback] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [inv, k] = await Promise.all([
        loadWithFallback(() => api.getInvoices(), demoInvoices),
        loadWithFallback(() => api.getKpis(), null),
      ])
      setInvoices(flattenInvoices(Array.isArray(inv.data) ? inv.data : demoInvoices))
      setKpis(k.data)
      setIsFallback(inv.isFallback || k.isFallback)
      if (inv.isFallback) setError(inv.error)
    } catch (err) {
      if (err && err.status === 401) { navigate('/signin', { replace: true }); return }
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => { load() }, [load])

  if (loading) return (<><Seo title="Invoices" description="All 9 invoice lines from 5 invoices, January to May 2026, checked against the contract." /><h1 tabIndex={-1}>Invoices</h1><Loading label="Loading invoices" /></>)
  if (invoices.length === 0) return (<><Seo title="Invoices" description="Invoice lines checked against the contract." /><h1 tabIndex={-1}>Invoices</h1><EmptyState title="No invoices yet" message="No invoice lines have been uploaded yet." /></>)

  const billed = invoices.reduce((s, l) => s + Number(l.lineTotal ?? 0), 0)
  const expected = 92200

  return (
    <div>
      <Seo title="Invoices" description="All 9 invoice lines from 5 invoices, January to May 2026, checked against the contract." />
      <nav className="breadcrumbs" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li aria-current="page">Invoices</li></ol></nav>
      <h1 tabIndex={-1}>Invoices</h1>
      <p className="lead">5 invoices, 9 lines, January to May 2026, issued by Northside Agency and received by Bright Retail. Flagged lines are highlighted and labelled, not shown by colour alone.</p>
      {amountsRedacted ? (
        <div className="demo-banner" role="status"><p><strong>Amounts hidden for your role:</strong> dollar amounts are shown as ranges, not exact figures.</p></div>
      ) : null}
      {isFallback ? (
        <div className="demo-banner" role="status"><p><strong>Demo data:</strong> the server could not be reached, so this page is showing the bundled demo data.</p></div>
      ) : null}
      {isFallback && error ? <ErrorState message="The API is unreachable, so the demo is showing bundled demo data below." onRetry={load} /> : null}

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">Invoice</th><th scope="col">Date</th><th scope="col">Line item</th><th scope="col">Qty</th><th scope="col">Unit price</th><th scope="col">Line total</th><th scope="col">Clause</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            {invoices.map((line, i) => {
              const flagged = (line.status === 'FLAGGED' || line.flagId || line.flag_id)
              const id = line.invoiceId || line.invoice_id
              return (
                <tr key={`${id}-${i}`} className={flagged ? 'flagged-row' : ''}>
                  <td>{id}</td>
                  <td>{line.date}</td>
                  <td>{line.lineItem || line.line_item}{flagged ? <span className="flag-tag">Flagged: {line.flagId || line.flag_id}</span> : null}</td>
                  <td>{line.quantity} {line.unit}</td>
                  <td>{formatAmount(line.unitPrice ?? line.unit_price, line.unitPriceRange)}</td>
                  <td>{formatAmount(line.lineTotal ?? line.line_total, line.lineTotalRange)}</td>
                  <td>{line.clause}</td>
                  <td>{flagged ? `Flagged (${line.flagId || line.flag_id})` : 'OK'}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="totals"><td colSpan="5">Total billed</td><td>{amountsRedacted ? (kpis?.billedRange || amountRange(billed)) : formatUSD(billed)}</td><td colSpan="2"></td></tr>
            <tr className="totals"><td colSpan="5">Expected under the contract</td><td>{amountsRedacted ? (kpis?.expectedRange || amountRange(expected)) : formatUSD(expected)}</td><td colSpan="2"></td></tr>
            <tr className="totals"><td colSpan="5">Gap</td><td>{amountsRedacted ? (kpis?.gapRange || amountRange(billed - expected)) : formatUSD(billed - expected)}</td><td colSpan="2"></td></tr>
          </tfoot>
        </table>
      </div>
      <p>Expected is 5 months retainer at {formatUSD(15000)}, plus the {formatUSD(11200)} one-time setup, plus {formatUSD(6000)} extra hours at the contract rate of $150 per hour: {formatUSD(expected)}.</p>
      <p><Link to="/review">Review the 3 flagged lines</Link></p>
    </div>
  )
}
