import { formatAmount } from '../lib/format.js'

const statusLabels = {
  open: 'Open: needs review',
  'agreed-exception': 'Resolved: agreed exception',
  disputed: 'Disputed',
  adjusted: 'Adjusted',
  approved: 'Approved',
  resolved: 'Resolved'
}

export function statusLabel(status) {
  return statusLabels[status] || status || 'Open'
}

// canAct: only Finance Lead and Org Admin may action a flag. For other
// roles the buttons are hidden and a plain explanation is shown instead,
// so nobody is left guessing why nothing happens. The server enforces this
// too: a direct API call with the wrong role still gets 403.
export default function FlagCard({ flag, onReview, busyAction, showDraft, draftText, onToggleDraft, canAct = true }) {
  const status = flag.status || 'open'
  const atRisk = flag.amountAtRisk ?? flag.amount ?? null
  const actions = [
    { action: 'approve', label: 'Approve' },
    { action: 'dispute', label: 'Dispute' },
    { action: 'adjust', label: 'Adjust' },
    { action: 'agreed-exception', label: 'Agreed exception' }
  ]
  return (
    <article className="flag-card" aria-labelledby={`${flag.id}-title`}>
      <div className="flag-head">
        <h3 id={`${flag.id}-title`}>{flag.id}: {flag.title || flag.summary || 'Flagged line'}</h3>
        <p className="flag-status"><span className="status-pill" data-status={status}>{statusLabel(status)}</span></p>
      </div>
      <dl className="flag-details">
        <div><dt>Invoice</dt><dd>{flag.invoiceId || flag.invoice_id || 'Not listed'}</dd></div>
        <div><dt>Invoice line</dt><dd>{flag.lineItem || flag.line_item || flag.line || 'Not listed'}</dd></div>
        <div><dt>Clause</dt><dd>Clause {flag.clause}</dd></div>
        <div><dt>Confidence</dt><dd>{flag.confidence || 'High'}</dd></div>
        <div><dt>Amount at risk</dt><dd>{formatAmount(atRisk, flag.amountAtRiskRange)}</dd></div>
        <div><dt>Suggested action</dt><dd>{flag.suggestedAction || flag.suggested_action || 'Review'}</dd></div>
      </dl>
      {flag.clauseQuote || flag.clause_quote ? (
        <blockquote><p>{flag.clauseQuote || flag.clause_quote}</p></blockquote>
      ) : null}
      {flag.note ? <p className="flag-note"><strong>Team note:</strong> {flag.note}</p> : null}
      {flag.math ? <p><strong>Exact math:</strong> {flag.math}</p> : null}
      {flag.explanation ? <p>{flag.explanation}</p> : null}
      {onReview && canAct ? (
        <div className="flag-actions" role="group" aria-label={`Review actions for ${flag.id}`}>
          {actions.map((a) => (
            <button
              key={a.action}
              type="button"
              className="btn btn-secondary"
              disabled={busyAction === a.action || status !== 'open'}
              onClick={() => onReview(flag, a.action)}
            >
              {busyAction === a.action ? 'Saving...' : a.label}
            </button>
          ))}
        </div>
      ) : onReview ? (
        <p className="muted">Only a Finance Lead or Org Admin can action a flag. Your role can comment on it below instead.</p>
      ) : null}
      {onToggleDraft && canAct ? (
        <div className="draft-area">
          <button type="button" className="btn btn-text" onClick={() => onToggleDraft(flag)} aria-expanded={showDraft ? 'true' : 'false'}>
            {showDraft ? 'Hide draft dispute email' : 'Show draft dispute email'}
          </button>
          {showDraft && draftText ? <pre className="draft-email">{draftText}</pre> : null}
        </div>
      ) : null}
    </article>
  )
}
