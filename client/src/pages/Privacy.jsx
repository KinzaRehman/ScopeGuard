import { Link } from 'react-router-dom'
import Seo from '../components/Seo.jsx'

// Public page: anyone can read how ScopeGuard handles data before signing in.
export default function Privacy() {
  return (
    <div>
      <Seo title="Privacy and data" description="How ScopeGuard handles your contract and invoice data: what is collected, who can see it, and how to ask for it to be exported or deleted." />
      <nav className="breadcrumbs" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li aria-current="page">Privacy and data</li></ol></nav>
      <h1 tabIndex={-1}>Privacy and data</h1>
      <p className="lead">ScopeGuard exists to settle arguments about money, not to create new ones about data. This page says plainly what is collected, who can see it, and how to get it back or have it deleted.</p>

      <section aria-labelledby="collect-heading">
        <h2 id="collect-heading">What is collected, and what is not</h2>
        <p>Only the fields needed to check an invoice against a contract: contract terms and clause text, team notes, invoice lines (description, quantity, price, date), milestones, and review actions. No bank details, no employee personal data beyond a work email and name for sign-in, and no data from any other system. The demo uses fictional companies (Northside Agency and Bright Retail) and no real personal data at all.</p>
      </section>

      <section aria-labelledby="who-heading">
        <h2 id="who-heading">Who can see what</h2>
        <ul>
          <li><strong>Your organisation</strong> sees the deals it is a party to, and nothing else. An organisation that is not a party to a deal cannot see that deal at all.</li>
          <li><strong>Internal notes</strong> stay inside your organisation. Only <strong>shared notes</strong> are visible to the counterparty. The same rule applies to comments on flags.</li>
          <li><strong>Viewer / Auditor and External Counterparty roles</strong> see dollar amounts as ranges (for example, $1,000–$5,000), never exact figures.</li>
          <li><strong>Roles are least privilege:</strong> only Finance Leads and Org Admins can approve, dispute, or adjust a flag. Project Managers and Legal Reviewers can comment, never action money.</li>
        </ul>
      </section>

      <section aria-labelledby="security-heading">
        <h2 id="security-heading">How it is protected</h2>
        <ul>
          <li><strong>Sign-in:</strong> email and password, with passwords stored only as bcrypt hashes, never in plain text. Sessions are short-lived JWTs (1 hour) in an httpOnly cookie, so page scripts cannot read them. Five failed sign-ins lock an account for 15 minutes.</li>
          <li><strong>In transit:</strong> TLS (https) in production. <strong>At rest:</strong> MongoDB Atlas encryption at rest.</li>
          <li><strong>No training on your data:</strong> client contract and invoice data is never used to train a model.</li>
          <li><strong>AI explanations:</strong> when watsonx.ai Granite is configured, only the single flag's clause quote, invoice line, and math are sent to it, and only to explain that flag. In fallback mode nothing is sent anywhere. The flag math itself is always plain code, never generated text.</li>
          <li><strong>Audit log:</strong> sign-ins, contract views, and flag actions are logged with who did them and when. Org Admins can read their own organisation's log.</li>
        </ul>
      </section>

      <section aria-labelledby="rights-heading">
        <h2 id="rights-heading">Your data, on request</h2>
        <p>Ask your Org Admin, or the ScopeGuard team, for an export of your organisation's data, or for it to be deleted. Exports include your contracts, invoices, notes, flags, and review actions. Deletion removes your organisation's data from ScopeGuard; audit entries needed for a dispute record are kept only as long as the contract requires, then deleted too.</p>
        <p><strong>Retention:</strong> demo data is kept only for the hackathon demo. In a real deployment, data is kept for the life of the contract plus the retention period your organisation agrees, and no longer.</p>
      </section>

      <section aria-labelledby="notbuilt-heading">
        <h2 id="notbuilt-heading">What is not built yet</h2>
        <p>Single sign-on (Google / IBM App ID OIDC), multi-factor authentication, field-level encryption, and SOC 2 compliance are deliberately not built for this demo. They are the next steps before any real client data goes in. Until then, do not upload real contracts or real personal data to the demo.</p>
      </section>
    </div>
  )
}
