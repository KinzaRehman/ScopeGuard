// Reports service: Salesforce-style reports, built from the same demo data
// and the same flag engine / simulator figures as the rest of the app.
// Pure functions over the raw store data: no HTTP logic, no invented
// figures. Every total is a plain-code sum of the rows shown, so a report
// and the dashboard can never disagree. See
// files/scopeguard-reports-forecasts-spec.md sections 3 and 9.
import { round2 } from '../utils/money.js';
import { amountRange } from './access.js';
import {
  BASE_ANNUAL_COST, RENEWAL_PROPOSAL, RENEWAL_GAP, TERMINATION_PENALTY,
} from './simulatorService.js';

export const REPORT_OBJECTS = [
  'contract', 'invoice', 'invoiceLine', 'flag', 'teamNote',
  'milestone', 'vendor', 'reviewAction', 'kpi',
];

// Fields each object may show in a report. Money fields are listed in
// MONEY_FIELDS so Viewer / External redaction can mask them exactly.
export const OBJECT_FIELDS = {
  contract: ['id', 'seller', 'buyer', 'title', 'termStart', 'termEnd', 'totalValue', 'monthlyRetainer', 'renewalProposal', 'renewalGap', 'terminationPenalty', 'slaTargetPct', 'rateCapPct', 'renewalDate', 'noticeBy'],
  invoice: ['id', 'date', 'month', 'seller', 'buyer', 'billed', 'expected', 'gap', 'spendPct', 'lines', 'flagCount'],
  invoiceLine: ['invoiceId', 'date', 'description', 'quantity', 'unit', 'unitPrice', 'lineTotal', 'expectedAmount', 'clause', 'status', 'flagId'],
  flag: ['id', 'type', 'title', 'invoiceId', 'invoiceLine', 'clause', 'billedAmount', 'expectedAmount', 'amountAtRisk', 'status', 'confidence', 'suggestedAction'],
  teamNote: ['id', 'clause', 'author', 'orgId', 'visibility', 'text'],
  milestone: ['id', 'title', 'status'],
  vendor: ['vendor', 'deal', 'buyer', 'seller', 'invoices', 'lines', 'flags', 'totalBilled', 'totalExpected', 'flaggedAmount', 'totalAtRisk', 'atRiskPctOfBilled', 'flaggedPctOfBilled'],
  reviewAction: ['flagId', 'action', 'orgId', 'userId', 'createdAt', 'amount'],
  kpi: ['month', 'billed', 'expected', 'gap', 'slaPct', 'milestonesDone', 'milestonesTotal'],
};

export const MONEY_FIELDS = new Set([
  'totalValue', 'monthlyRetainer', 'renewalProposal', 'renewalGap', 'terminationPenalty',
  'billed', 'expected', 'gap', 'unitPrice', 'lineTotal', 'expectedAmount',
  'billedAmount', 'amountAtRisk', 'totalBilled', 'totalExpected', 'flaggedAmount',
  'amount', 'totalGap', 'totalAtRisk', 'totalRecovered', 'totalAgreedException',
  'totalFlagged', 'renewalCost', 'switchCost',
]);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function monthLabel(dateStr) {
  if (!dateStr) return '';
  const [y, m] = String(dateStr).split('-');
  return `${MONTHS[Number(m) - 1] || ''} ${y}`;
}
function monthKey(dateStr) {
  return String(dateStr || '').slice(0, 7);
}

// Expected amount for one invoice line: the flag's expected amount when the
// line is flagged, otherwise the billed line total. FLAG-01's line is
// expected $0 (included for Q1, agreed exception), FLAG-02's is $6,000
// (40 hrs x $150), FLAG-03's is $0 (duplicate of a one-time fee).
export function expectedForLine(line, flags) {
  const flag = (flags || []).find(
    (f) => f.invoiceId === line.invoiceId && Number(f.invoiceLine) === Number(line.invoiceLine),
  );
  if (flag) return Number(flag.expectedAmount ?? 0);
  return Number(line.lineTotal ?? 0);
}

export function invoiceRows(invoices, flags) {
  return (invoices || []).map((inv) => {
    const lines = (inv.lines || []).map((l) => ({ ...l, invoiceId: inv.id, invoiceDate: inv.date, invoiceLine: l.line }));
    const billed = lines.reduce((s, l) => s + Number(l.lineTotal || 0), 0);
    const expected = lines.reduce((s, l) => s + expectedForLine(l, flags), 0);
    const flagged = (flags || []).filter((f) => f.invoiceId === inv.id);
    return {
      id: inv.id, date: inv.date, month: monthLabel(inv.date), monthKey: monthKey(inv.date),
      seller: inv.seller, buyer: inv.buyer, billed, expected, gap: round2(billed - expected),
      spendPct: expected ? round2((billed / expected) * 100) : null,
      lines: lines.length, flagCount: flagged.length,
    };
  });
}

export function invoiceLineRows(invoices, flags) {
  const rows = [];
  for (const inv of invoices || []) {
    for (const line of inv.lines || []) {
      const flag = (flags || []).find(
        (f) => f.invoiceId === inv.id && Number(f.invoiceLine) === Number(line.line),
      );
      rows.push({
        invoiceId: inv.id, date: inv.date, description: line.description,
        quantity: line.quantity, unit: line.unit, unitPrice: line.unitPrice,
        lineTotal: line.lineTotal, expectedAmount: expectedForLine({ ...line, invoiceId: inv.id, invoiceLine: line.line }, flags),
        clause: line.clause, status: line.status, flagId: flag ? flag.id : null,
      });
    }
  }
  return rows;
}

export function flagRows(flags) {
  return (flags || []).map((f) => ({
    id: f.id, type: f.type, title: f.title, invoiceId: f.invoiceId,
    invoiceLine: f.invoiceLine, clause: f.clause,
    billedAmount: Number(f.billedAmount ?? 0), expectedAmount: Number(f.expectedAmount ?? 0),
    amountAtRisk: Number(f.amountAtRisk ?? 0), status: f.status,
    confidence: f.confidence, suggestedAction: f.suggestedAction,
  }));
}

export function getObjectRows(object, data) {
  const { contract, invoices, flags, notes, milestones, kpis, reviewActions } = data || {};
  switch (object) {
    case 'contract': {
      const c = contract || {};
      return [{
        id: c.id, seller: c.seller, buyer: c.buyer, title: c.title,
        termStart: c.termStart, termEnd: c.termEnd, totalValue: c.totalValue,
        monthlyRetainer: c.monthlyRetainer,
        renewalProposal: c.terms?.renewalProposal ?? RENEWAL_PROPOSAL,
        renewalGap: RENEWAL_GAP, terminationPenalty: c.terms?.terminationPenalty ?? TERMINATION_PENALTY,
        slaTargetPct: c.terms?.slaTargetPct, rateCapPct: c.terms?.rateCapPct,
        renewalDate: '2027-01-01', noticeBy: '2026-11-02',
      }];
    }
    case 'invoice': return invoiceRows(invoices, flags);
    case 'invoiceLine': return invoiceLineRows(invoices, flags);
    case 'flag': return flagRows(flags);
    case 'teamNote':
      return (notes || []).map((n) => ({
        id: n.id, clause: n.clause, author: n.author, orgId: n.orgId,
        visibility: n.visibility, text: n.text,
      }));
    case 'milestone':
      return (milestones || []).map((m) => ({ id: m.id, title: m.title, status: m.status }));
    case 'vendor': {
      const invRows = invoiceRows(invoices, flags);
      const billed = invRows.reduce((s, r) => s + r.billed, 0);
      const expected = invRows.reduce((s, r) => s + r.expected, 0);
      const flagged = (flags || []).reduce((s, f) => s + Number(f.billedAmount || 0) - Number(f.expectedAmount || 0), 0);
      const atRisk = (flags || []).reduce((s, f) => s + Number(f.amountAtRisk || 0), 0);
      return [{
        vendor: contract?.seller || 'Northside Agency', deal: 'Northside Agency x Bright Retail: Marketing SOW 2026',
        buyer: contract?.buyer || 'Bright Retail', seller: contract?.seller || 'Northside Agency',
        invoices: (invoices || []).length,
        lines: (invoices || []).reduce((s, i) => s + (i.lines || []).length, 0),
        flags: (flags || []).length, totalBilled: billed, totalExpected: expected,
        flaggedAmount: flagged, totalAtRisk: atRisk,
        atRiskPctOfBilled: billed ? Math.round((atRisk / billed) * 1000) / 10 : null,
        flaggedPctOfBilled: billed ? Math.round((flagged / billed) * 1000) / 10 : null,
      }];
    }
    case 'reviewAction':
      return (reviewActions || []).map((a) => {
        const flag = (flags || []).find((f) => f.id === a.flagId);
        return {
          flagId: a.flagId, action: a.action, orgId: a.orgId, userId: a.userId,
          createdAt: a.createdAt,
          amount: a.action === 'adjust' && flag ? Number(flag.amountAtRisk || 0) : null,
        };
      });
    case 'kpi': {
      // Monthly snapshot, Jan-May 2026, from the demo invoice table.
      const invRows = invoiceRows(invoices, flags);
      return invRows.map((r) => ({
        month: r.month, billed: r.billed, expected: r.expected, gap: r.gap,
        slaPct: kpis?.slaPct ?? null,
        milestonesDone: kpis?.milestonesDone ?? null,
        milestonesTotal: kpis?.milestonesTotal ?? null,
      }));
    }
    default: throw new Error(`Unknown report object: ${object}`);
  }
}

// --- Header totals (spec 3.4): plain-code sums of the rows shown. ----------
export function headerTotals(object, rows) {
  const sum = (key) => rows.reduce((s, r) => s + Number(r[key] || 0), 0);
  const totals = { rowsShown: rows.length };
  if (object === 'flag') {
    // "Flagged" is the gap (billed minus expected): $3,600 + $1,200 +
    // $11,200 = $16,000, not the raw billed sum of $22,000.
    totals.totalFlagged = rows.reduce((s, r) => s + Number(r.billedAmount || 0) - Number(r.expectedAmount || 0), 0);
    totals.totalAtRisk = rows.filter((r) => r.status === 'open' || r.status === 'dispute')
      .reduce((s, r) => s + Number(r.amountAtRisk || 0), 0);
    totals.totalRecovered = rows.filter((r) => r.status === 'adjust')
      .reduce((s, r) => s + Number(r.amountAtRisk || 0), 0);
    totals.totalAgreedException = rows.filter((r) => r.status === 'agreed-exception')
      .reduce((s, r) => s + Number(r.billedAmount || 0), 0);
  }
  if (object === 'invoice' || object === 'kpi') {
    totals.totalBilled = sum('billed');
    totals.totalExpected = sum('expected');
    totals.totalGap = sum('gap');
  }
  if (object === 'invoiceLine') {
    totals.totalBilled = sum('lineTotal');
    totals.totalExpected = sum('expectedAmount');
    totals.totalGap = round2(totals.totalBilled - totals.totalExpected);
  }
  if (object === 'vendor') {
    totals.totalBilled = sum('totalBilled');
    totals.totalExpected = sum('totalExpected');
    totals.totalFlagged = sum('flaggedAmount');
    totals.totalAtRisk = sum('totalAtRisk');
  }
  return totals;
}

function groupRows(rows, groupBy, object = 'flag') {
  if (!groupBy) return null;
  const groups = new Map();
  for (const row of rows) {
    const key = String(row[groupBy] ?? '—');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.entries()].map(([key, group]) => ({ key, rows: group, subtotals: headerTotals(object, group) }));
}

// --- View filtering / sorting (spec 3.3) -----------------------------------
const OPERATORS = ['equals', 'not-equals', 'greater-than', 'less-than', 'contains', 'is-open', 'is-resolved', 'in-date-range'];
export { OPERATORS };

export function applyFilters(rows, filters = []) {
  let out = [...rows];
  for (const filter of filters || []) {
    const { field, operator, value } = filter;
    if (!field || !OPERATORS.includes(operator)) continue;
    out = out.filter((row) => {
      const v = row[field];
      switch (operator) {
        case 'equals': return String(v ?? '') === String(value ?? '');
        case 'not-equals': return String(v ?? '') !== String(value ?? '');
        case 'greater-than': return Number(v) > Number(value);
        case 'less-than': return Number(v) < Number(value);
        case 'contains': return String(v ?? '').toLowerCase().includes(String(value ?? '').toLowerCase());
        case 'is-open': return v === 'open' || v === 'dispute';
        case 'is-resolved': return v !== 'open' && v !== 'dispute';
        case 'in-date-range': {
          if (!Array.isArray(value) || value.length !== 2) return true;
          return String(v || '') >= String(value[0]) && String(v || '') <= String(value[1]);
        }
        default: return true;
      }
    });
  }
  return out;
}

export function applySort(rows, sort) {
  if (!sort?.field) return rows;
  const dir = sort.direction === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const av = a[sort.field]; const bv = b[sort.field];
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
  });
}

function pickColumns(rows, columns) {
  if (!columns || !columns.length) return rows;
  return rows.map((row) => {
    const out = {};
    for (const c of columns) if (c in row) out[c] = row[c];
    return out;
  });
}

// Run a saved or ad-hoc view over one object. Returns the same shape as a
// canned report run, so the client renders both the same way.
export function runView(object, view, data) {
  const allRows = getObjectRows(object, data);
  const filtered = applyFilters(allRows, view?.filters || []);
  const sorted = applySort(filtered, view?.sort);
  const columns = view?.columns?.length ? view.columns : (OBJECT_FIELDS[object] || []);
  const rows = pickColumns(sorted, columns);
  const totals = headerTotals(object, sorted);
  const groups = view?.groupBy
    ? groupRows(sorted, view.groupBy, object).map((g) => ({
      key: g.key, rows: pickColumns(g.rows, columns), subtotals: g.subtotals,
    }))
    : null;
  return {
    object, columns, rows, groups, totals,
    summary: `${sorted.length} row${sorted.length === 1 ? '' : 's'} match this view.`,
  };
}

// --- The 6 canned reports (spec 3.5) ---------------------------------------
export const CANNED_REPORTS = [
  { id: 'at-risk-by-flag-type', title: 'At risk by flag type', object: 'flag', description: 'Flags grouped by type, with the dollars at risk in each group.' },
  { id: 'spend-vs-contract-by-month', title: 'Spend vs contract by month', object: 'invoice', description: 'Billed vs expected each month, Jan to May 2026.' },
  { id: 'sla-and-milestones', title: 'SLA and milestones', object: 'milestone', description: 'SLA and milestone delivery against the contract targets.' },
  { id: 'renewal-exposure', title: 'Renewal exposure', object: 'contract', description: 'What renewing, renegotiating, or switching costs, and the notice date.' },
  { id: 'vendor-overbilling-pattern', title: 'Vendor overbilling pattern', object: 'vendor', description: 'How the overbilling breaks down by flag type for the vendor.' },
  { id: 'flag-resolution-time', title: 'Flag resolution time', object: 'reviewAction', description: 'Flags by status, and how resolution is tracking.' },
];

export function runCannedReport(reportId, data) {
  const def = CANNED_REPORTS.find((r) => r.id === reportId);
  if (!def) {
    const err = new Error(`Unknown report: ${reportId}`);
    err.status = 404;
    throw err;
  }
  const { flags, invoices, contract, kpis, reviewActions } = data || {};
  switch (reportId) {
    case 'at-risk-by-flag-type': {
      const rows = flagRows(flags);
      const totals = headerTotals('flag', rows);
      const groups = groupRows(rows, 'type');
      return {
        ...def, columns: ['id', 'type', 'title', 'invoiceId', 'clause', 'billedAmount', 'expectedAmount', 'amountAtRisk', 'status'],
        rows, groups, totals,
        summary: `${rows.length} flags, $${totals.totalAtRisk.toLocaleString('en-US')} still at risk, $${totals.totalAgreedException.toLocaleString('en-US')} agreed as included.`,
      };
    }
    case 'spend-vs-contract-by-month': {
      const rows = invoiceRows(invoices, flags);
      const totals = headerTotals('invoice', rows);
      return {
        ...def, columns: ['month', 'id', 'billed', 'expected', 'gap', 'spendPct', 'flagCount'],
        rows, groups: null, totals,
        summary: `$${totals.totalBilled.toLocaleString('en-US')} billed vs $${totals.totalExpected.toLocaleString('en-US')} expected, a $${totals.totalGap.toLocaleString('en-US')} gap (${totals.totalExpected ? Math.round((totals.totalBilled / totals.totalExpected) * 100) : 0}% of expected).`,
      };
    }
    case 'sla-and-milestones': {
      const rows = (data.milestones || []).map((m) => ({ id: m.id, title: m.title, status: m.status }));
      const slaPct = kpis?.slaPct ?? null;
      return {
        ...def,
        columns: ['id', 'title', 'status'],
        rows, groups: null,
        totals: {
          rowsShown: rows.length, slaPct, slaOnTime: kpis?.slaOnTime ?? null,
          slaTotal: kpis?.slaTotal ?? null, slaTargetPct: kpis?.slaTargetPct ?? null,
          milestonesDone: kpis?.milestonesDone ?? null, milestonesTotal: kpis?.milestonesTotal ?? null,
        },
        summary: `SLA ${slaPct}% (${kpis?.slaOnTime ?? '?'} of ${kpis?.slaTotal ?? '?'} deliverables on time, target ${kpis?.slaTargetPct ?? '?'}%), milestones ${kpis?.milestonesDone ?? '?'} of ${kpis?.milestonesTotal ?? '?'}. Milestone detail is summary only in the demo: no invented milestone names or due dates.`,
      };
    }
    case 'renewal-exposure': {
      const rows = getObjectRows('contract', data);
      return {
        ...def,
        columns: ['seller', 'buyer', 'title', 'termEnd', 'totalValue', 'renewalProposal', 'renewalGap', 'terminationPenalty', 'renewalDate', 'noticeBy'],
        rows, groups: null,
        totals: { rowsShown: 1, renewalGap: RENEWAL_GAP, terminationPenalty: TERMINATION_PENALTY, switchCost: BASE_ANNUAL_COST + TERMINATION_PENALTY },
        summary: `Renewing as proposed costs $${RENEWAL_PROPOSAL.toLocaleString('en-US')} vs $${BASE_ANNUAL_COST.toLocaleString('en-US')} contracted, a $${RENEWAL_GAP.toLocaleString('en-US')} gap. Switching costs $${(BASE_ANNUAL_COST + TERMINATION_PENALTY).toLocaleString('en-US')} in year 1. Notice is due by 2 November 2026.`,
      };
    }
    case 'vendor-overbilling-pattern': {
      const rows = getObjectRows('vendor', data);
      const totals = headerTotals('vendor', rows);
      const flagGroups = groupRows(flagRows(flags), 'type');
      return {
        ...def,
        columns: ['vendor', 'invoices', 'lines', 'flags', 'totalBilled', 'totalExpected', 'flaggedAmount', 'totalAtRisk', 'atRiskPctOfBilled', 'flaggedPctOfBilled'],
        rows, groups: flagGroups, totals,
        summary: `One vendor, Northside Agency: $${totals.totalAtRisk.toLocaleString('en-US')} at risk is ${rows[0]?.atRiskPctOfBilled ?? '?'}% of $${totals.totalBilled.toLocaleString('en-US')} billed; $${totals.totalFlagged.toLocaleString('en-US')} flagged is ${rows[0]?.flaggedPctOfBilled ?? '?'}% of billed.`,
      };
    }
    case 'flag-resolution-time': {
      const rows = flagRows(flags);
      const resolved = rows.filter((r) => r.status !== 'open').length;
      const open = rows.length - resolved;
      const resolvedByReview = (reviewActions || []).length;
      // The demo has no flag creation dates, so no average resolution time
      // can be computed honestly. It appears only once review actions with
      // timestamps exist AND a flag creation date is recorded; until then
      // the report says so plainly instead of inventing a duration.
      return {
        ...def,
        columns: ['id', 'type', 'status', 'amountAtRisk', 'suggestedAction'],
        rows, groups: null,
        totals: {
          rowsShown: rows.length, flagsFound: rows.length, resolved, open,
          resolvedByReview, averageResolutionDays: null,
        },
        summary: `${rows.length} flags found, ${resolved} resolved, ${open} open. ${resolvedByReview === 0 ? 'No resolved-by-review actions yet, so there is no average resolution time.' : `${resolvedByReview} review action${resolvedByReview === 1 ? '' : 's'} recorded.`} FLAG-01 was resolved instantly by a team note (agreed exception).`,
      };
    }
    default: throw new Error(`Unknown report: ${reportId}`);
  }
}

// --- Redaction for Viewer / External roles (spec 3.6) ----------------------
// Money fields become null plus a range bucket; counts, SLA, milestones,
// statuses and clause text stay exact. The flag math string is never
// included in report rows, so it cannot leak exact figures.
export function maskReport(report, user) {
  if (!user || (user.role !== 'viewer' && user.role !== 'external')) return report;
  const maskRow = (row) => {
    const out = { ...row, amountRedacted: true };
    for (const key of Object.keys(out)) {
      if (MONEY_FIELDS.has(key) && typeof out[key] === 'number') {
        out[`${key}Range`] = amountRange(out[key]);
        out[key] = null;
      }
    }
    return out;
  };
  const maskTotals = (totals) => {
    if (!totals) return totals;
    const out = { ...totals };
    for (const key of Object.keys(out)) {
      if (MONEY_FIELDS.has(key) && typeof out[key] === 'number') {
        out[`${key}Range`] = amountRange(out[key]);
        out[key] = null;
      }
    }
    return out;
  };
  return {
    ...report,
    amountRedacted: true,
    rows: (report.rows || []).map(maskRow),
    groups: (report.groups || []).map((g) => ({
      ...g, rows: (g.rows || []).map(maskRow), subtotals: maskTotals(g.subtotals),
    })),
    totals: maskTotals(report.totals),
    summary: 'Exact dollar amounts are hidden for your role. Counts, statuses, and percentages are shown.',
  };
}

export default {
  REPORT_OBJECTS, OBJECT_FIELDS, CANNED_REPORTS,
  getObjectRows, headerTotals, applyFilters, applySort, runView,
  runCannedReport, maskReport, invoiceRows, invoiceLineRows, flagRows,
};
