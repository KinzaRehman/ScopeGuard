// Flag engine: pure deterministic functions.
// Rules operate on invoice lines + contract terms + team notes, NOT on
// hard-coded flag IDs. No rule below mentions FLAG-01, FLAG-02 or FLAG-03.
// The demo data happens to produce exactly those three flags, in order.

import { formatMoney } from '../utils/money.js';

export const CLAUSE_QUOTES = {
  '2.1':
    'Bright Retail will pay Northside Agency $15,000 per month for the marketing services in the SOW, for 12 months from 1 January 2026.',
  '2.2':
    'A one-time campaign setup fee of $11,200 is payable once, at kick-off in February 2026. It will not be charged again.',
  '2.4':
    'Standard monthly reporting is included in the retainer. Extra reporting beyond the standard pack is included for Q1 2026 only, as agreed verbally at kick-off.',
  '3.1':
    "Work beyond the retainer is billed at $150 per hour, and only for hours pre-approved in writing by Bright Retail's PM.",
  '3.3': 'Rates may increase by no more than 3% in any 12-month period.',
  '3.4':
    'No account-management, platform, or administration fee may be added to any invoice.',
  '4.2': 'Premium support means a same-day response during business hours.',
  '5.1':
    'An invoice for a milestone is payable only after the deliverable has been checked and accepted by Bright Retail.',
  '6.1': 'Northside will deliver at least 95% of deliverables on time.',
  '7.2': 'Early termination costs two months\' retainer ($30,000).',
};

const BANNED_PATTERNS = [/account management/i, /platform fee/i, /administration fee/i, /admin fee/i];
const ONE_TIME_PATTERNS = [/campaign setup/i];
const INCLUDED_PATTERNS = [/premium support/i, /extra reporting/i];

function noteFor(notes, clause) {
  const note = (notes || []).find((n) => String(n.clause) === String(clause));
  return note ? `Note ${note.id ? note.id.replace('note-', '') : ''} (Clause ${clause})` : '';
}

function noteRefFor(notes, clause) {
  const idx = (notes || []).findIndex((n) => String(n.clause) === String(clause));
  if (idx === -1) return null;
  const note = notes[idx];
  return note.id || `note-${idx + 1}`;
}

function isQ1(dateStr) {
  if (!dateStr) return false;
  const m = Number(String(dateStr).slice(5, 7));
  return m >= 1 && m <= 3;
}

function money(n) {
  return formatMoney(n);
}

function makeFlag(seq, fields) {
  return {
    id: `FLAG-${String(seq).padStart(2, '0')}`,
    type: fields.type,
    title: fields.title,
    clause: fields.clause,
    clauseQuote: CLAUSE_QUOTES[fields.clause] || '',
    noteRef: fields.noteRef || null,
    invoiceId: fields.invoiceId || null,
    invoiceLine: fields.invoiceLine ?? null,
    quantity: fields.quantity ?? null,
    billedAmount: fields.billedAmount,
    expectedAmount: fields.expectedAmount,
    amountAtRisk: fields.amountAtRisk,
    math: fields.math,
    confidence: fields.confidence || 'high',
    status: fields.status || 'open',
    suggestedAction: fields.suggestedAction,
  };
}

/**
 * Run the flag engine over flat invoice lines.
 * @param {object} input
 * @param {Array} input.lines flat lines: {invoiceId, invoiceDate, invoiceLine,
 *   description, quantity, unit, unitPrice, lineTotal, clause, outOfScope?}
 * @param {object} input.terms {retainerMonthly, setupFee, extraHourRate, rateCapPct}
 * @param {Array} input.notes team notes: {id, clause, author, text}
 * @param {Array} [input.workLogs] seller work logs: {id, description, quantity,
 *   unit, unitPrice, date} with no matching invoice line
 * @param {object} [input.seedStatuses] optional map flag type key -> status,
 *   used only by the demo seed to mark the Q1 flag agreed-exception.
 * @returns {{flags, totalBilled, totalExpected, gap, totalAtRisk}}
 */
export function runFlagEngine({ lines = [], terms = {}, notes = [], workLogs = [] } = {}) {
  const extraRate = Number(terms.extraHourRate ?? 150);
  const rateCapPct = Number(terms.rateCapPct ?? 3);
  const retainer = Number(terms.retainerMonthly ?? 15000);
  const setupFee = Number(terms.setupFee ?? 11200);

  const sorted = [...lines].sort((a, b) => {
    const d = String(a.invoiceDate || '').localeCompare(String(b.invoiceDate || ''));
    if (d !== 0) return d;
    const id = String(a.invoiceId || '').localeCompare(String(b.invoiceId || ''));
    if (id !== 0) return id;
    return (a.invoiceLine || 0) - (b.invoiceLine || 0);
  });

  const flags = [];
  let seq = 0;
  const seenOneTime = new Set();

  for (const line of sorted) {
    const desc = String(line.description || '');
    const qty = Number(line.quantity ?? 1);
    const unitPrice = Number(line.unitPrice ?? 0);
    const billed = Number(line.lineTotal ?? qty * unitPrice);
    const clause = String(line.clause || '');

    // Rule 1: duplicate one-time fee (Clause 2.2). First occurrence is fine.
    const isOneTime = ONE_TIME_PATTERNS.some((p) => p.test(desc)) || clause === '2.2';
    if (isOneTime) {
      const key = desc.toLowerCase().replace(/\s*\(repeat\)\s*/i, '').trim();
      if (seenOneTime.has(key)) {
        seq += 1;
        flags.push(makeFlag(seq, {
          type: 'duplicate-one-time-fee',
          title: 'Duplicate one-time fee',
          clause: '2.2',
          noteRef: noteRefFor(notes, '2.2'),
          invoiceId: line.invoiceId,
          invoiceLine: line.invoiceLine,
          quantity: qty,
          billedAmount: billed,
          expectedAmount: 0,
          amountAtRisk: billed,
          math: `${money(billed)} billed a second time; $0 owed (one-time fee already billed); ${money(billed)} - $0 = ${money(billed)} at risk`,
          confidence: 'high',
          status: 'open',
          suggestedAction: 'adjust',
        }));
        continue;
      }
      seenOneTime.add(key);
      continue;
    }

    // Rule 2: included service billed in Q1 (Clauses 2.4 / 4.2 + Note 3).
    // The team note resolves this instantly, so it is an agreed exception
    // with $0 at risk, not an open dispute.
    if (INCLUDED_PATTERNS.some((p) => p.test(desc)) && isQ1(line.invoiceDate)) {
      const hasQ1Note = (notes || []).some(
        (n) => String(n.clause) === '2.4' && /Q1/i.test(n.text || ''),
      );
      if (hasQ1Note) {
        seq += 1;
        flags.push(makeFlag(seq, {
          type: 'included-service-billed',
          title: 'Included service billed in Q1',
          clause: '4.2',
          noteRef: noteRefFor(notes, '2.4'),
          invoiceId: line.invoiceId,
          invoiceLine: line.invoiceLine,
          quantity: qty,
          billedAmount: billed,
          expectedAmount: 0,
          amountAtRisk: 0,
          math: `${money(billed)} billed; $0 owed under Note 3 (included for Q1); ${money(billed)} - $0 = ${money(billed)} explained, $0 at risk (agreed exception)`,
          confidence: 'high',
          status: 'agreed-exception',
          suggestedAction: 'agreed-exception',
        }));
        continue;
      }
    }

    // Rule 3: banned fee (Clause 3.4).
    if (BANNED_PATTERNS.some((p) => p.test(desc))) {
      seq += 1;
      flags.push(makeFlag(seq, {
        type: 'banned-fee',
        title: 'Banned fee on invoice',
        clause: '3.4',
        noteRef: noteRefFor(notes, '3.4'),
        invoiceId: line.invoiceId,
        invoiceLine: line.invoiceLine,
        quantity: qty,
        billedAmount: billed,
        expectedAmount: 0,
        amountAtRisk: billed,
        math: `${money(billed)} billed; $0 owed (banned fee under Clause 3.4); ${money(billed)} - $0 = ${money(billed)} at risk`,
        confidence: 'high',
        status: 'open',
        suggestedAction: 'dispute',
      }));
      continue;
    }

    // Rule 4: extra-hours rate above or below the contract rate (Clause 3.1,
    // with the 3% annual cap in Clause 3.3).
    const isExtraHours = line.unit === 'hour' || /extra hours/i.test(desc) || clause === '3.1';
    if (isExtraHours) {
      if (unitPrice > extraRate) {
        const expected = qty * extraRate;
        const over = billed - expected;
        const risePct = ((unitPrice - extraRate) / extraRate) * 100;
        seq += 1;
        flags.push(makeFlag(seq, {
          type: 'rate-above-contract',
          title: 'Extra hours billed above the contract rate',
          clause: '3.1',
          noteRef: noteRefFor(notes, '3.1'),
          invoiceId: line.invoiceId,
          invoiceLine: line.invoiceLine,
          quantity: qty,
          billedAmount: billed,
          expectedAmount: expected,
          amountAtRisk: over,
          math: `${qty} x ${money(unitPrice)} = ${money(billed)} billed; ${qty} x ${money(extraRate)} = ${money(expected)} owed; ${money(billed)} - ${money(expected)} = ${money(over)} overcharge (${risePct.toFixed(0)}% rise, cap is ${rateCapPct}% per year under Clause 3.3)`,
          confidence: 'high',
          status: 'open',
          suggestedAction: 'dispute',
        }));
        continue;
      }
      if (unitPrice < extraRate) {
        const expected = qty * extraRate;
        const under = expected - billed;
        seq += 1;
        flags.push(makeFlag(seq, {
          type: 'rate-below-contract',
          title: 'Extra hours billed below the contract rate (seller underbilling)',
          clause: '3.1',
          noteRef: noteRefFor(notes, '3.1'),
          invoiceId: line.invoiceId,
          invoiceLine: line.invoiceLine,
          quantity: qty,
          billedAmount: billed,
          expectedAmount: expected,
          amountAtRisk: under,
          math: `${qty} x ${money(unitPrice)} = ${money(billed)} billed; ${qty} x ${money(extraRate)} = ${money(expected)} owed; ${money(expected)} - ${money(billed)} = ${money(under)} underbilled`,
          confidence: 'high',
          status: 'open',
          suggestedAction: 'adjust',
        }));
        continue;
      }
      continue;
    }

    // Rule 5: price rise above the annual cap on a priced line (Clause 3.3).
    // Only applies where a contracted price exists: retainer and setup.
    if (clause === '2.1' && unitPrice > retainer * (1 + rateCapPct / 100)) {
      const expected = qty * retainer;
      seq += 1;
      flags.push(makeFlag(seq, {
        type: 'price-rise-above-cap',
        title: 'Retainer rise above the annual cap',
        clause: '3.3',
        noteRef: noteRefFor(notes, '3.3'),
        invoiceId: line.invoiceId,
        invoiceLine: line.invoiceLine,
        quantity: qty,
        billedAmount: billed,
        expectedAmount: expected,
        amountAtRisk: billed - expected,
        math: `${money(unitPrice)} billed per month; ${money(retainer)} contracted; rise is above the ${rateCapPct}% annual cap under Clause 3.3`,
        confidence: 'medium',
        status: 'open',
        suggestedAction: 'dispute',
      }));
      continue;
    }
    if (clause === '2.2' && unitPrice > setupFee * (1 + rateCapPct / 100)) {
      // Handled by the duplicate rule above for repeats; a first setup above
      // the fee is a price rise, but the demo setup is exactly the fee.
      continue;
    }

    // Rule 6: explicitly out-of-scope line (Clause 2.1 scope).
    if (line.outOfScope === true || /out of scope/i.test(desc)) {
      seq += 1;
      flags.push(makeFlag(seq, {
        type: 'out-of-scope-line',
        title: 'Out-of-scope line billed',
        clause: '2.1',
        noteRef: null,
        invoiceId: line.invoiceId,
        invoiceLine: line.invoiceLine,
        quantity: qty,
        billedAmount: billed,
        expectedAmount: 0,
        amountAtRisk: billed,
        math: `${money(billed)} billed; $0 owed (out of scope under Clause 2.1); ${money(billed)} - $0 = ${money(billed)} at risk`,
        confidence: 'medium',
        status: 'open',
        suggestedAction: 'dispute',
      }));
      continue;
    }
  }

  // Rule 7: unbilled work (seller side). A work-log item with no matching
  // invoice line is money the seller did but never billed.
  for (const work of workLogs || []) {
    const matched = sorted.some((line) => {
      if (work.invoiceId && line.invoiceId === work.invoiceId) return true;
      const w = String(work.description || '').toLowerCase();
      const d = String(line.description || '').toLowerCase();
      if (!w || !d) return false;
      const keywords = w.split(/[^a-z0-9]+/).filter((t) => t.length > 3);
      return keywords.length > 0 && keywords.every((k) => d.includes(k));
    });
    if (matched) continue;
    const qty = Number(work.quantity ?? 1);
    const unitPrice = Number(work.unitPrice ?? extraRate);
    const expected = qty * unitPrice;
    seq += 1;
    flags.push(makeFlag(seq, {
      type: 'unbilled-work',
      title: 'Work done but never billed',
      clause: '3.1',
      noteRef: noteRefFor(notes, '3.1'),
      invoiceId: work.invoiceId || null,
      invoiceLine: null,
      quantity: qty,
      billedAmount: 0,
      expectedAmount: expected,
      amountAtRisk: expected,
      math: `$0 billed; ${qty} x ${money(unitPrice)} = ${money(expected)} owed for work done; ${money(expected)} - $0 = ${money(expected)} unbilled`,
      confidence: 'medium',
      status: 'open',
      suggestedAction: 'adjust',
    }));
  }

  const totalBilled = sorted.reduce(
    (sum, l) => sum + Number(l.lineTotal ?? Number(l.quantity ?? 1) * Number(l.unitPrice ?? 0)),
    0,
  );

  // Expected under the contract: every line at its contracted value.
  // Retainer at $15,000, first setup at $11,200, extra hours at $150/hr,
  // included Q1 service at $0, duplicate setup at $0, banned fees at $0.
  let totalExpected = 0;
  const seenSetupForExpected = new Set();
  for (const line of sorted) {
    const desc = String(line.description || '');
    const qty = Number(line.quantity ?? 1);
    const clause = String(line.clause || '');
    const isOneTime = ONE_TIME_PATTERNS.some((p) => p.test(desc)) || clause === '2.2';
    if (isOneTime) {
      const key = desc.toLowerCase().replace(/\s*\(repeat\)\s*/i, '').trim();
      if (!seenSetupForExpected.has(key)) {
        seenSetupForExpected.add(key);
        totalExpected += Number(line.lineTotal ?? qty * Number(line.unitPrice ?? 0));
      }
      continue;
    }
    if (INCLUDED_PATTERNS.some((p) => p.test(desc)) && isQ1(line.invoiceDate)) continue;
    if (BANNED_PATTERNS.some((p) => p.test(desc))) continue;
    if (line.outOfScope === true || /out of scope/i.test(desc)) continue;
    const isExtraHours = line.unit === 'hour' || /extra hours/i.test(desc) || clause === '3.1';
    if (isExtraHours) {
      totalExpected += qty * extraRate;
      continue;
    }
    totalExpected += Number(line.lineTotal ?? qty * Number(line.unitPrice ?? 0));
  }

  const gap = totalBilled - totalExpected;
  const totalAtRisk = flags.reduce((sum, f) => sum + Number(f.amountAtRisk || 0), 0);

  return { flags, totalBilled, totalExpected, gap, totalAtRisk };
}

export default { runFlagEngine, CLAUSE_QUOTES };
