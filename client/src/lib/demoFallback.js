// Exact demo figures from the locked ScopeGuard demo dataset.
// Northside Agency (seller) x Bright Retail (buyer), 12-month marketing SOW,
// $180,000 total, $15,000/month retainer, Jan-Dec 2026.
// Billed $108,200 vs expected $92,200 = $16,000 gap. At risk $12,400.

export const demoContract = {
  seller: 'Northside Agency',
  buyer: 'Bright Retail',
  title: 'Marketing SOW',
  term: '1 January - 31 December 2026',
  totalValue: 180000,
  monthlyRetainer: 15000,
  terms: [
    { term: 'Monthly retainer', value: '$15,000, payable monthly', clause: '2.1' },
    { term: 'Campaign setup', value: '$11,200, one-time only, charged once at kick-off', clause: '2.2' },
    { term: 'Extra work rate', value: '$150/hour, for work beyond the retainer', clause: '3.1' },
    { term: 'Rate cap', value: 'Rates may rise at most 3% per year, not per invoice', clause: '3.3' },
    { term: 'Premium support', value: 'Same-day response during business hours; it is NOT 24/7 cover', clause: '4.2' },
    { term: 'Extra reporting', value: 'Included for Q1 2026 only, by verbal agreement recorded in a team note', clause: '2.4 (see Note 3)' },
    { term: 'Banned fees', value: 'No separate "account management" or "platform" fees; only retainer, agreed setup, and pre-approved extra hours may be billed', clause: '3.4' },
    { term: 'Milestone rule', value: 'A milestone invoice is only payable once the deliverable is checked and accepted', clause: '5.1' },
    { term: 'SLA target', value: '95% of deliverables on time', clause: '6.1' },
    { term: 'Renewal', value: 'Auto-renews 1 January 2027 unless either side gives 60 days notice', clause: '7.1' },
    { term: 'Termination penalty', value: 'Early termination costs 2 months retainer ($30,000)', clause: '7.2' },
    { term: 'Renewal proposal on file', value: 'Northside has proposed $218,000 for 2027', clause: '-' }
  ],
  clauses: [
    { clause: '2.1', title: 'Retainer', text: 'Bright Retail will pay Northside Agency $15,000 per month for the marketing services in the SOW, for 12 months from 1 January 2026.' },
    { clause: '2.2', title: 'Campaign setup', text: 'A one-time campaign setup fee of $11,200 is payable once, at kick-off in February 2026. It will not be charged again.' },
    { clause: '2.4', title: 'Reporting', text: 'Standard monthly reporting is included in the retainer. Extra reporting beyond the standard pack is included for Q1 2026 only, as agreed verbally at kick-off.' },
    { clause: '3.1', title: 'Extra hours', text: 'Work beyond the retainer is billed at $150 per hour, and only for hours pre-approved in writing by Bright Retail\u2019s PM.' },
    { clause: '3.3', title: 'Rate cap', text: 'Rates may increase by no more than 3% in any 12-month period. (The cap is per year, not per invoice.)' },
    { clause: '3.4', title: 'Banned fees', text: 'No account-management, platform, or administration fee may be added to any invoice.' },
    { clause: '4.2', title: 'Premium support', text: 'Premium support means a same-day response during business hours. It does not mean 24/7 cover.' },
    { clause: '5.1', title: 'Milestones', text: 'An invoice for a milestone is payable only after the deliverable has been checked and accepted by Bright Retail.' },
    { clause: '6.1', title: 'SLA', text: 'Northside will deliver at least 95% of deliverables on time.' },
    { clause: '7.2', title: 'Termination', text: 'Early termination costs two months\u2019 retainer ($30,000).' }
  ],
  notes: [
    { id: 'note-1', clause: '4.2', author: 'Northside PM', text: 'Premium support means same-day response, not 24/7. Bright\u2019s team knows this, we confirmed it on the kick-off call.', visibility: 'shared', orgId: 'org-northside' },
    { id: 'note-2', clause: '3.3', author: 'Bright PM', text: 'The 3% cap applies per year, not per invoice. A 20% jump on one invoice is not a "small annual rise".', visibility: 'shared', orgId: 'org-bright' },
    { id: 'note-3', clause: '2.4', author: 'Bright PM', text: 'We verbally agreed the extra reporting pack is included for Q1 only. After March it is billable, but only if we ask for it.', visibility: 'shared', orgId: 'org-bright' },
    { id: 'note-4', clause: '2.2', author: 'Northside PM', text: 'Campaign setup is a one-time fee. It was billed once, in February. If it appears again, it is a duplicate.', visibility: 'internal', orgId: 'org-northside' },
    { id: 'note-5', clause: '3.1', author: 'Bright PM', text: 'Extra hours need my written pre-approval. No approval on file, no payment, flag it.', visibility: 'internal', orgId: 'org-bright' },
    { id: 'note-6', clause: '5.1', author: 'Northside PM', text: 'Milestone invoices go out only after Bright signs off the deliverable. Check the sign-off date before paying.', visibility: 'shared', orgId: 'org-northside' }
  ]
}

export const demoInvoices = [
  { invoiceId: 'NS-2026-01', date: '2026-01-31', seller: 'Northside Agency', buyer: 'Bright Retail', lineItem: 'Monthly retainer, January 2026', quantity: 1, unit: 'month', unitPrice: 15000, lineTotal: 15000, clause: '2.1', status: 'OK', flagId: null },
  { invoiceId: 'NS-2026-02', date: '2026-02-28', seller: 'Northside Agency', buyer: 'Bright Retail', lineItem: 'Monthly retainer, February 2026', quantity: 1, unit: 'month', unitPrice: 15000, lineTotal: 15000, clause: '2.1', status: 'OK', flagId: null },
  { invoiceId: 'NS-2026-02', date: '2026-02-28', seller: 'Northside Agency', buyer: 'Bright Retail', lineItem: 'Campaign setup, one-time kick-off fee', quantity: 1, unit: 'fee', unitPrice: 11200, lineTotal: 11200, clause: '2.2', status: 'OK', flagId: null },
  { invoiceId: 'NS-2026-03', date: '2026-03-31', seller: 'Northside Agency', buyer: 'Bright Retail', lineItem: 'Monthly retainer, March 2026', quantity: 1, unit: 'month', unitPrice: 15000, lineTotal: 15000, clause: '2.1', status: 'OK', flagId: null },
  { invoiceId: 'NS-2026-03', date: '2026-03-31', seller: 'Northside Agency', buyer: 'Bright Retail', lineItem: 'Premium support, March 2026', quantity: 1, unit: 'month', unitPrice: 3600, lineTotal: 3600, clause: '4.2 / Note 3', status: 'FLAGGED', flagId: 'FLAG-01' },
  { invoiceId: 'NS-2026-04', date: '2026-04-30', seller: 'Northside Agency', buyer: 'Bright Retail', lineItem: 'Monthly retainer, April 2026', quantity: 1, unit: 'month', unitPrice: 15000, lineTotal: 15000, clause: '2.1', status: 'OK', flagId: null },
  { invoiceId: 'NS-2026-04', date: '2026-04-30', seller: 'Northside Agency', buyer: 'Bright Retail', lineItem: 'Extra hours, campaign optimisation (40 hours)', quantity: 40, unit: 'hour', unitPrice: 180, lineTotal: 7200, clause: '3.1', status: 'FLAGGED', flagId: 'FLAG-02' },
  { invoiceId: 'NS-2026-05', date: '2026-05-31', seller: 'Northside Agency', buyer: 'Bright Retail', lineItem: 'Monthly retainer, May 2026', quantity: 1, unit: 'month', unitPrice: 15000, lineTotal: 15000, clause: '2.1', status: 'OK', flagId: null },
  { invoiceId: 'NS-2026-05', date: '2026-05-31', seller: 'Northside Agency', buyer: 'Bright Retail', lineItem: 'Campaign setup, one-time kick-off fee (repeat)', quantity: 1, unit: 'fee', unitPrice: 11200, lineTotal: 11200, clause: '2.2', status: 'FLAGGED', flagId: 'FLAG-03' }
]

export const demoFlags = [
  {
    id: 'FLAG-01',
    title: 'Premium support billed, but included for Q1',
    invoiceId: 'NS-2026-03',
    lineItem: 'Premium support, March 2026',
    lineTotal: 3600,
    clause: '4.2',
    clauseQuote: 'Premium support means a same-day response during business hours. It does not mean 24/7 cover.',
    note: 'Note 3 (Bright PM): We verbally agreed the extra reporting pack is included for Q1 only. After March it is billable, but only if we ask for it.',
    math: '$3,600 charged; $0 owed under Note 3',
    amount: 3600,
    amountAtRisk: 0,
    confidence: 'High',
    status: 'agreed-exception',
    suggestedAction: 'agreed-exception',
    explanation: 'Billed, but extra reporting and premium support was agreed included for Q1 only, so nothing is owed for this March line.'
  },
  {
    id: 'FLAG-02',
    title: 'Extra hours billed above the contract rate',
    invoiceId: 'NS-2026-04',
    lineItem: 'Extra hours, campaign optimisation (40 hours)',
    lineTotal: 7200,
    clause: '3.1',
    clauseQuote: 'Work beyond the retainer is billed at $150 per hour, and only for hours pre-approved in writing by Bright Retail\u2019s PM.',
    note: 'Clause 3.3: Rates may increase by no more than 3% in any 12-month period. The cap is per year, not per invoice.',
    math: '40 x $180 = $7,200 billed; 40 x $150 = $6,000 owed; overcharge $1,200',
    amount: 1200,
    amountAtRisk: 1200,
    confidence: 'High',
    status: 'open',
    suggestedAction: 'dispute',
    explanation: 'The contract rate is $150 per hour, not $180 per hour. The 20% jump also breaks the 3% annual rate cap in Clause 3.3.'
  },
  {
    id: 'FLAG-03',
    title: 'Campaign setup billed a second time',
    invoiceId: 'NS-2026-05',
    lineItem: 'Campaign setup, one-time kick-off fee (repeat)',
    lineTotal: 11200,
    clause: '2.2',
    clauseQuote: 'A one-time campaign setup fee of $11,200 is payable once, at kick-off in February 2026. It will not be charged again.',
    note: 'Note 4 (Northside PM): Campaign setup is a one-time fee. It was billed once, in February. If it appears again, it is a duplicate.',
    math: '$11,200 billed a second time; $0 owed',
    amount: 11200,
    amountAtRisk: 11200,
    confidence: 'High',
    status: 'open',
    suggestedAction: 'adjust',
    explanation: 'Setup is one-time and was already billed in NS-2026-02. This repeat charge in NS-2026-05 is a duplicate.'
  }
]

export const demoKpis = {
  sla: 94,
  slaOnTime: 47,
  slaTotal: 50,
  slaTarget: 95,
  milestonesHit: 9,
  milestonesTotal: 10,
  billed: 108200,
  expected: 92200,
  spendPct: 117,
  gap: 16000,
  totalAtRisk: 12400,
  flagsFound: 3,
  flagsResolved: 1,
  flagsOpen: 2,
  recovered: 3600,
  contractValue: 180000,
  renewalProposal: 218000,
  renewalGap: 38000,
  termination: 30000,
  unchallengedYearly: 14400
}

export const demoSimulatorDefaults = {
  volumePct: 20,
  ratePct: 5,
  seats: 10,
  scenario: 'renew',
  baseCost: 180000,
  renewalProposal: 218000,
  renewalGap: 38000,
  termination: 30000,
  perSeatPerYear: 1800,
  unchallengedYearly: 14400
}

export function disputeEmailForFlag(flag) {
  return [
    `Subject: Dispute: ${flag.id} on invoice ${flag.invoiceId}`,
    '',
    `Hi Northside Agency team,`,
    '',
    `We are disputing this line on invoice ${flag.invoiceId}: ${flag.lineItem}.`,
    '',
    `Contract reference: Clause ${flag.clause}. ${flag.clauseQuote}`,
    '',
    `Our check: ${flag.math}.`,
    '',
    `Amount at risk: $${Number(flag.amountAtRisk || flag.amount || 0).toLocaleString('en-US')}. Please correct the invoice and confirm the revised total.`,
    '',
    'Thanks,',
    'Bright Retail'
  ].join('\n')
}
