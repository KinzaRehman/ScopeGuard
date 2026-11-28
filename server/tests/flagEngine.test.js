import test from 'node:test';
import assert from 'node:assert/strict';
import { runFlagEngine } from '../src/services/flagEngine.js';
import { seed, flatLines } from '../src/services/demoData.js';

const demoTerms = seed().contract.terms;
const demoNotes = seed().notes;

test('demo data reproduces exactly FLAG-01, FLAG-02, FLAG-03', () => {
  const { flags } = runFlagEngine({ lines: flatLines(), terms: demoTerms, notes: demoNotes });
  assert.equal(flags.length, 3);
  assert.deepEqual(flags.map((f) => f.id), ['FLAG-01', 'FLAG-02', 'FLAG-03']);
});

test('demo totals are exactly $108,200 billed, $92,200 expected, $16,000 gap, $12,400 at risk', () => {
  const result = runFlagEngine({ lines: flatLines(), terms: demoTerms, notes: demoNotes });
  assert.equal(result.totalBilled, 108200);
  assert.equal(result.totalExpected, 92200);
  assert.equal(result.gap, 16000);
  assert.equal(result.totalAtRisk, 12400);
});

test('FLAG-01 is the Q1 premium support flag, agreed exception, $0 at risk', () => {
  const { flags } = runFlagEngine({ lines: flatLines(), terms: demoTerms, notes: demoNotes });
  const f = flags[0];
  assert.equal(f.invoiceId, 'NS-2026-03');
  assert.equal(f.clause, '4.2');
  assert.equal(f.billedAmount, 3600);
  assert.equal(f.expectedAmount, 0);
  assert.equal(f.amountAtRisk, 0);
  assert.equal(f.status, 'agreed-exception');
  assert.match(f.math, /3,600/);
});

test('FLAG-02 is 40 extra hours at $180 vs $150, $1,200 overcharge', () => {
  const { flags } = runFlagEngine({ lines: flatLines(), terms: demoTerms, notes: demoNotes });
  const f = flags[1];
  assert.equal(f.invoiceId, 'NS-2026-04');
  assert.equal(f.quantity, 40);
  assert.equal(f.billedAmount, 7200);
  assert.equal(f.expectedAmount, 6000);
  assert.equal(f.amountAtRisk, 1200);
  assert.equal(f.status, 'open');
  assert.equal(f.math, '40 x $180 = $7,200 billed; 40 x $150 = $6,000 owed; $7,200 - $6,000 = $1,200 overcharge (20% rise, cap is 3% per year under Clause 3.3)');
});

test('FLAG-03 is the duplicate campaign setup, $11,200 at risk', () => {
  const { flags } = runFlagEngine({ lines: flatLines(), terms: demoTerms, notes: demoNotes });
  const f = flags[2];
  assert.equal(f.invoiceId, 'NS-2026-05');
  assert.equal(f.type, 'duplicate-one-time-fee');
  assert.equal(f.billedAmount, 11200);
  assert.equal(f.expectedAmount, 0);
  assert.equal(f.amountAtRisk, 11200);
  assert.equal(f.status, 'open');
});

test('every flag carries all required fields', () => {
  const { flags } = runFlagEngine({ lines: flatLines(), terms: demoTerms, notes: demoNotes });
  const required = ['id', 'type', 'title', 'clause', 'clauseQuote', 'noteRef', 'invoiceId', 'invoiceLine', 'quantity', 'billedAmount', 'expectedAmount', 'amountAtRisk', 'math', 'confidence', 'status', 'suggestedAction'];
  for (const f of flags) {
    for (const key of required) assert.ok(key in f, `flag ${f.id} missing ${key}`);
    assert.ok(f.clauseQuote.length > 0);
    assert.ok(f.math.length > 0);
  }
});

test('seller side: rate below contract flags underbilling', () => {
  const lines = [{
    invoiceId: 'NS-TEST-01', invoiceDate: '2026-06-30', invoiceLine: 1,
    description: 'Extra hours, campaign optimisation (10 hours)',
    quantity: 10, unit: 'hour', unitPrice: 120, lineTotal: 1200, clause: '3.1',
  }];
  const { flags, totalAtRisk } = runFlagEngine({ lines, terms: demoTerms, notes: demoNotes });
  assert.equal(flags.length, 1);
  assert.equal(flags[0].type, 'rate-below-contract');
  assert.equal(flags[0].billedAmount, 1200);
  assert.equal(flags[0].expectedAmount, 1500);
  assert.equal(flags[0].amountAtRisk, 300);
  assert.equal(totalAtRisk, 300);
});

test('seller side: unbilled work is flagged with $0 billed', () => {
  const lines = [{
    invoiceId: 'NS-TEST-01', invoiceDate: '2026-06-30', invoiceLine: 1,
    description: 'Monthly retainer, June 2026',
    quantity: 1, unit: 'month', unitPrice: 15000, lineTotal: 15000, clause: '2.1',
  }];
  const workLogs = [{
    id: 'work-1', description: 'Extra hours, landing page build',
    quantity: 8, unit: 'hour', unitPrice: 150, date: '2026-06-15',
  }];
  const { flags } = runFlagEngine({ lines, terms: demoTerms, notes: demoNotes, workLogs });
  assert.equal(flags.length, 1);
  assert.equal(flags[0].type, 'unbilled-work');
  assert.equal(flags[0].billedAmount, 0);
  assert.equal(flags[0].expectedAmount, 1200);
  assert.equal(flags[0].amountAtRisk, 1200);
});

test('seller side: billed work does not produce an unbilled-work flag', () => {
  const lines = [{
    invoiceId: 'NS-TEST-01', invoiceDate: '2026-06-30', invoiceLine: 1,
    description: 'Extra hours, landing page build (8 hours)',
    quantity: 8, unit: 'hour', unitPrice: 150, lineTotal: 1200, clause: '3.1',
  }];
  const workLogs = [{
    id: 'work-1', description: 'Extra hours, landing page build',
    quantity: 8, unit: 'hour', unitPrice: 150, date: '2026-06-15',
  }];
  const { flags } = runFlagEngine({ lines, terms: demoTerms, notes: demoNotes, workLogs });
  assert.equal(flags.length, 0);
});

test('banned fee and out-of-scope lines are flagged', () => {
  const lines = [
    { invoiceId: 'NS-T-01', invoiceDate: '2026-06-30', invoiceLine: 1, description: 'Platform fee, June 2026', quantity: 1, unit: 'fee', unitPrice: 500, lineTotal: 500, clause: '3.4' },
    { invoiceId: 'NS-T-01', invoiceDate: '2026-06-30', invoiceLine: 2, description: 'Video production (out of scope)', quantity: 1, unit: 'fee', unitPrice: 2000, lineTotal: 2000, clause: '2.1', outOfScope: true },
  ];
  const { flags, totalAtRisk } = runFlagEngine({ lines, terms: demoTerms, notes: demoNotes });
  assert.equal(flags.length, 2);
  assert.equal(flags[0].type, 'banned-fee');
  assert.equal(flags[1].type, 'out-of-scope-line');
  assert.equal(totalAtRisk, 2500);
});

test('a first one-time setup fee is not flagged', () => {
  const lines = [{
    invoiceId: 'NS-T-01', invoiceDate: '2026-02-28', invoiceLine: 1,
    description: 'Campaign setup, one-time kick-off fee',
    quantity: 1, unit: 'fee', unitPrice: 11200, lineTotal: 11200, clause: '2.2',
  }];
  const { flags } = runFlagEngine({ lines, terms: demoTerms, notes: demoNotes });
  assert.equal(flags.length, 0);
});
