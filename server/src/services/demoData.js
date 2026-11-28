// Demo seed data for ScopeGuard.
// Fictional deal: Northside Agency (seller) x Bright Retail (buyer).
// Source files: scopeguard-demo-invoices.csv, scopeguard-demo-contract.md,
// scopeguard-demo-dataset.md. No figures here are invented; they match those
// files exactly.

export const contract = {
  id: 'contract-northside-bright-2026',
  seller: 'Northside Agency',
  buyer: 'Bright Retail',
  title: 'Marketing SOW 2026',
  termStart: '2026-01-01',
  termEnd: '2026-12-31',
  totalValue: 180000,
  monthlyRetainer: 15000,
  terms: {
    retainerMonthly: 15000,
    setupFee: 11200,
    extraHourRate: 150,
    rateCapPct: 3,
    slaTargetPct: 95,
    terminationPenalty: 30000,
    renewalProposal: 218000,
  },
  clauses: [
    {
      id: '2.1',
      title: 'Retainer',
      quote:
        'Bright Retail will pay Northside Agency $15,000 per month for the marketing services in the SOW, for 12 months from 1 January 2026.',
    },
    {
      id: '2.2',
      title: 'Campaign setup',
      quote:
        'A one-time campaign setup fee of $11,200 is payable once, at kick-off in February 2026. It will not be charged again.',
    },
    {
      id: '2.4',
      title: 'Reporting',
      quote:
        'Standard monthly reporting is included in the retainer. Extra reporting beyond the standard pack is included for Q1 2026 only, as agreed verbally at kick-off.',
    },
    {
      id: '3.1',
      title: 'Extra hours',
      quote:
        'Work beyond the retainer is billed at $150 per hour, and only for hours pre-approved in writing by Bright Retail\'s PM.',
    },
    {
      id: '3.3',
      title: 'Rate cap',
      quote: 'Rates may increase by no more than 3% in any 12-month period.',
    },
    {
      id: '3.4',
      title: 'Banned fees',
      quote:
        'No account-management, platform, or administration fee may be added to any invoice.',
    },
    {
      id: '4.2',
      title: 'Premium support',
      quote: 'Premium support means a same-day response during business hours.',
    },
    {
      id: '5.1',
      title: 'Milestones',
      quote:
        'An invoice for a milestone is payable only after the deliverable has been checked and accepted by Bright Retail.',
    },
    {
      id: '6.1',
      title: 'SLA',
      quote: 'Northside will deliver at least 95% of deliverables on time.',
    },
    {
      id: '7.1',
      title: 'Renewal',
      quote:
        'Auto-renews 1 January 2027 unless either side gives 60 days\' notice.',
    },
    {
      id: '7.2',
      title: 'Termination',
      quote: 'Early termination costs two months\' retainer ($30,000).',
    },
  ],
};

export const teamNotes = [
  {
    id: 'note-1',
    clause: '4.2',
    author: 'Northside PM',
    text: 'Premium support means same-day response, not 24/7. Bright\'s team knows this, we confirmed it on the kick-off call.',
  },
  {
    id: 'note-2',
    clause: '3.3',
    author: 'Bright PM',
    text: 'The 3% cap applies per year, not per invoice. A 20% jump on one invoice is not a small annual rise.',
  },
  {
    id: 'note-3',
    clause: '2.4',
    author: 'Bright PM',
    text: 'We verbally agreed the extra reporting pack is included for Q1 only. After March it is billable, but only if we ask for it.',
  },
  {
    id: 'note-4',
    clause: '2.2',
    author: 'Northside PM',
    text: 'Campaign setup is a one-time fee. It was billed once, in February. If it appears again, it is a duplicate.',
  },
  {
    id: 'note-5',
    clause: '3.1',
    author: 'Bright PM',
    text: 'Extra hours need my written pre-approval. No approval on file, no payment, flag it.',
  },
  {
    id: 'note-6',
    clause: '5.1',
    author: 'Northside PM',
    text: 'Milestone invoices go out only after Bright signs off the deliverable. Check the sign-off date before paying.',
  },
];

export const invoices = [
  {
    id: 'NS-2026-01',
    date: '2026-01-31',
    seller: 'Northside Agency',
    buyer: 'Bright Retail',
    lines: [
      {
        line: 1,
        description: 'Monthly retainer, January 2026',
        quantity: 1,
        unit: 'month',
        unitPrice: 15000,
        lineTotal: 15000,
        clause: '2.1',
        status: 'OK',
      },
    ],
  },
  {
    id: 'NS-2026-02',
    date: '2026-02-28',
    seller: 'Northside Agency',
    buyer: 'Bright Retail',
    lines: [
      {
        line: 1,
        description: 'Monthly retainer, February 2026',
        quantity: 1,
        unit: 'month',
        unitPrice: 15000,
        lineTotal: 15000,
        clause: '2.1',
        status: 'OK',
      },
      {
        line: 2,
        description: 'Campaign setup, one-time kick-off fee',
        quantity: 1,
        unit: 'fee',
        unitPrice: 11200,
        lineTotal: 11200,
        clause: '2.2',
        status: 'OK',
      },
    ],
  },
  {
    id: 'NS-2026-03',
    date: '2026-03-31',
    seller: 'Northside Agency',
    buyer: 'Bright Retail',
    lines: [
      {
        line: 1,
        description: 'Monthly retainer, March 2026',
        quantity: 1,
        unit: 'month',
        unitPrice: 15000,
        lineTotal: 15000,
        clause: '2.1',
        status: 'OK',
      },
      {
        line: 2,
        description: 'Premium support, March 2026',
        quantity: 1,
        unit: 'month',
        unitPrice: 3600,
        lineTotal: 3600,
        clause: '4.2',
        status: 'FLAGGED',
      },
    ],
  },
  {
    id: 'NS-2026-04',
    date: '2026-04-30',
    seller: 'Northside Agency',
    buyer: 'Bright Retail',
    lines: [
      {
        line: 1,
        description: 'Monthly retainer, April 2026',
        quantity: 1,
        unit: 'month',
        unitPrice: 15000,
        lineTotal: 15000,
        clause: '2.1',
        status: 'OK',
      },
      {
        line: 2,
        description: 'Extra hours, campaign optimisation (40 hours)',
        quantity: 40,
        unit: 'hour',
        unitPrice: 180,
        lineTotal: 7200,
        clause: '3.1',
        status: 'FLAGGED',
      },
    ],
  },
  {
    id: 'NS-2026-05',
    date: '2026-05-31',
    seller: 'Northside Agency',
    buyer: 'Bright Retail',
    lines: [
      {
        line: 1,
        description: 'Monthly retainer, May 2026',
        quantity: 1,
        unit: 'month',
        unitPrice: 15000,
        lineTotal: 15000,
        clause: '2.1',
        status: 'OK',
      },
      {
        line: 2,
        description: 'Campaign setup, one-time kick-off fee (repeat)',
        quantity: 1,
        unit: 'fee',
        unitPrice: 11200,
        lineTotal: 11200,
        clause: '2.2',
        status: 'FLAGGED',
      },
    ],
  },
];

export const milestones = [
  { id: 'm1', title: 'Kick-off and campaign setup', status: 'done' },
  { id: 'm2', title: 'January campaign launch', status: 'done' },
  { id: 'm3', title: 'February reporting pack', status: 'done' },
  { id: 'm4', title: 'March campaign optimisation', status: 'done' },
  { id: 'm5', title: 'April creative refresh', status: 'done' },
  { id: 'm6', title: 'May audience review', status: 'done' },
  { id: 'm7', title: 'Q1 performance review', status: 'done' },
  { id: 'm8', title: 'Q2 planning', status: 'done' },
  { id: 'm9', title: 'Channel expansion', status: 'done' },
  { id: 'm10', title: 'Mid-year audit', status: 'pending' },
];

export const kpiBase = {
  slaOnTime: 47,
  slaTotal: 50,
  slaTargetPct: 95,
  milestonesDone: 9,
  milestonesTotal: 10,
};

// Flat invoice lines, in invoice date order, for the flag engine.
export function flatLines() {
  const out = [];
  for (const inv of invoices) {
    for (const line of inv.lines) {
      out.push({
        invoiceId: inv.id,
        invoiceDate: inv.date,
        invoiceLine: line.line,
        description: line.description,
        quantity: line.quantity,
        unit: line.unit,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        clause: line.clause,
        status: line.status,
      });
    }
  }
  return out;
}

export const seedData = {
  contract,
  notes: teamNotes,
  invoices,
  milestones,
  kpiBase,
};

export function seed() {
  // Return a deep copy so callers cannot mutate the exported seed.
  return JSON.parse(JSON.stringify(seedData));
}

export default seedData;
