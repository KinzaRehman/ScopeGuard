import test from 'node:test';
import assert from 'node:assert/strict';
import { explainFlag, isGraniteConfigured, fallbackExplanation } from '../src/services/graniteService.js';
import { runFlagEngine } from '../src/services/flagEngine.js';
import { seed, flatLines } from '../src/services/demoData.js';

test('without watsonx env, explainFlag falls back and never throws', async () => {
  assert.equal(isGraniteConfigured(), false);
  const { flags } = runFlagEngine({
    lines: flatLines(), terms: seed().contract.terms, notes: seed().notes,
  });
  const result = await explainFlag(flags[1]);
  assert.equal(result.source, 'fallback');
  assert.ok(result.explanation.includes('NS-2026-04'));
  assert.ok(result.explanation.includes('$1,200'));
  assert.ok(result.explanation.length > 50);
});

test('fallback explanation is built from the flag clause, line and math', () => {
  const text = fallbackExplanation({
    title: 'Duplicate one-time fee', clause: '2.2',
    clauseQuote: 'It will not be charged again.',
    invoiceId: 'NS-2026-05', invoiceLine: 2,
    billedAmount: 11200, expectedAmount: 0, amountAtRisk: 11200,
    math: '$11,200 billed a second time; $0 owed',
    suggestedAction: 'adjust',
  });
  assert.ok(text.includes('NS-2026-05'));
  assert.ok(text.includes('It will not be charged again.'));
  assert.ok(text.includes('$11,200 billed a second time'));
});
