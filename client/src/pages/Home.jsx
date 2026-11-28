import { Link } from 'react-router-dom'
import Seo from '../components/Seo.jsx'
import { formatUSD } from '../lib/format.js'

export default function Home() {
  return (
    <div>
      <Seo title="Home" description="ScopeGuard holds the signed contract, checks every invoice against it, flags out-of-scope charges for human review, and models renewal costs." />
      <section className="hero" aria-labelledby="home-heading">
        <h1 id="home-heading" tabIndex={-1}>One contract, both sides, no surprises</h1>
        <p className="lead">
          ScopeGuard is a two-sided contract auditor. It holds the signed contract, checks every invoice
          against it, and flags out-of-scope charges for a human to review, before the money is gone.
        </p>
        <div className="cta-row">
          <Link className="btn btn-primary" to="/dashboard">See the demo dashboard</Link>
          <Link className="btn" to="/review">Review the 3 flags</Link>
        </div>
      </section>

      <section aria-labelledby="problem-heading">
        <h2 id="problem-heading">The two-sided problem</h2>
        <div className="card-grid">
          <article className="card">
            <h3>For the buyer</h3>
            <p>Invoices arrive every month, and each one has to be checked by hand against a contract nobody has time to re-read. A duplicate fee or a rate rise slips through, and the budget is gone before anyone notices.</p>
          </article>
          <article className="card">
            <h3>For the seller</h3>
            <p>Work done in good faith can go unbilled, or a fair charge can look wrong because the shared understanding was never written down. Disputes then cost the relationship, not just the invoice.</p>
          </article>
        </div>
        <p>Both sides share the same contract, the same invoices, and the same notes, so a flag is a conversation, not an accusation.</p>
      </section>

      <section aria-labelledby="how-heading">
        <h2 id="how-heading">How it works</h2>
        <ol className="steps">
          <li><strong>Upload the contract and add team notes.</strong> Both sides record what was agreed, including verbal agreements, so nothing lives only in someone's head.</li>
          <li><strong>ScopeGuard checks every invoice line.</strong> Each line is matched to a clause and a team note, and anything out of scope is flagged with the exact math.</li>
          <li><strong>A human reviews each flag.</strong> Approve, dispute, adjust, or mark it an agreed exception. Then model what happens next: renew, renegotiate, or switch.</li>
        </ol>
      </section>

      <section aria-labelledby="demo-heading">
        <h2 id="demo-heading">The demo deal</h2>
        <div className="card">
          <p><strong>Northside Agency</strong> (seller) and <strong>Bright Retail</strong> (buyer): a 12-month marketing SOW, January to December 2026.</p>
          <ul>
            <li>Total contract value: {formatUSD(180000)}</li>
            <li>Monthly retainer: {formatUSD(15000)}</li>
            <li>Billed January to May 2026: {formatUSD(108200)}, against {formatUSD(92200)} expected, a gap of {formatUSD(16000)}</li>
            <li>Flags found: 3, with {formatUSD(12400)} still at risk</li>
            <li>Renewal proposal for 2027: {formatUSD(218000)}, which is {formatUSD(38000)} more than the current contract</li>
          </ul>
          <p className="muted">Demo data only: Northside Agency and Bright Retail are fictional.</p>
          <Link className="btn btn-primary" to="/dashboard">Open the dashboard</Link>
        </div>
      </section>
    </div>
  )
}
