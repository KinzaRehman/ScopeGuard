// Shape helpers for the contract payload.
//
// The server stores contract terms as a named-values object (retainerMonthly,
// setupFee, extraHourRate, ...) because the flag engine reads them by name.
// The Contract page renders a terms table, which needs an array of
// { term, value, clause } rows. The bundled demo data already uses the array
// form, so this normalises the server form into the same shape the page
// expects. Without this, the page called .map() on the object, threw during
// render, and React unmounted the whole app to a blank page.
//
// Server clauses use { id, title, quote }; the page renders
// { clause, title, text }. Normalise those too.
import { demoContract } from './demoFallback.js'

function money(n) {
  return Number.isFinite(Number(n)) ? `$${Number(n).toLocaleString('en-US')}` : '—'
}

export function termsTableFrom(data) {
  if (Array.isArray(data?.terms)) return data.terms
  if (Array.isArray(data?.termsTable)) return data.termsTable
  const t = data?.terms
  if (t && typeof t === 'object') {
    return [
      { term: 'Monthly retainer', value: `${money(t.retainerMonthly)}, payable monthly`, clause: '2.1' },
      { term: 'Campaign setup', value: `${money(t.setupFee)}, one-time only, charged once at kick-off`, clause: '2.2' },
      { term: 'Extra work rate', value: `${money(t.extraHourRate)}/hour, for work beyond the retainer`, clause: '3.1' },
      { term: 'Rate cap', value: `Rates may rise at most ${t.rateCapPct ?? 3}% per year, not per invoice`, clause: '3.3' },
      { term: 'Premium support', value: 'Same-day response during business hours; it is NOT 24/7 cover', clause: '4.2' },
      { term: 'Extra reporting', value: 'Included for Q1 2026 only, by verbal agreement recorded in a team note', clause: '2.4 (see Note 3)' },
      { term: 'Banned fees', value: 'No separate "account management" or "platform" fees; only retainer, agreed setup, and pre-approved extra hours may be billed', clause: '3.4' },
      { term: 'Milestone rule', value: 'A milestone invoice is only payable once the deliverable is checked and accepted', clause: '5.1' },
      { term: 'SLA target', value: `${t.slaTargetPct ?? 95}% of deliverables on time`, clause: '6.1' },
      { term: 'Renewal', value: 'Auto-renews 1 January 2027 unless either side gives 60 days notice', clause: '7.1' },
      { term: 'Termination penalty', value: `Early termination costs 2 months retainer (${money(t.terminationPenalty)})`, clause: '7.2' },
      { term: 'Renewal proposal on file', value: `Northside has proposed ${money(t.renewalProposal)} for 2027`, clause: '-' },
    ]
  }
  return demoContract.terms
}

export function clausesFrom(data) {
  const list = Array.isArray(data?.clauses) ? data.clauses : demoContract.clauses
  return list.map((c) => ({
    clause: c.clause || c.id || '',
    title: c.title || '',
    text: c.text || c.quote || '',
  }))
}
