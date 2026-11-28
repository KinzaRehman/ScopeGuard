import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSimulator } from '../src/services/simulatorService.js';

test('renew is $218,000 at 0 volume, 0 rate, 0 seats', () => {
  const r = computeSimulator({ volumePct: 0, ratePct: 0, seats: 0, scenario: 'renew' });
  assert.equal(r.twelveMonthCost, 218000);
  assert.equal(r.scenarios.renew.twelveMonthCost, 218000);
});

test('renegotiate is $180,000 at 0/0/0', () => {
  const r = computeSimulator({ volumePct: 0, ratePct: 0, seats: 0, scenario: 'renegotiate' });
  assert.equal(r.twelveMonthCost, 180000);
});

test('switch is $210,000 in year 1 at 0/0/0 (base plus $30,000 termination)', () => {
  const r = computeSimulator({ volumePct: 0, ratePct: 0, seats: 0, scenario: 'switch' });
  assert.equal(r.twelveMonthCost, 210000);
  assert.equal(r.terminationPenalty, 30000);
});

test('renewal gap is $38,000 and unchallenged cost is $14,400/yr', () => {
  const r = computeSimulator({ volumePct: 0, ratePct: 0, seats: 0, scenario: 'renew' });
  assert.equal(r.renewalGap, 38000);
  assert.equal(r.renewalProposal, 218000);
  assert.equal(r.baseAnnualCost, 180000);
  assert.equal(r.unchallengedAnnualCost, 14400);
  assert.equal(r.unchallengedCostPerYear, 14400);
});

test('volume and rate scale only the variable portion above baseline', () => {
  const r = computeSimulator({ volumePct: 20, ratePct: 0, seats: 0, scenario: 'renegotiate' });
  // Variable: $14,400 x 1.20 = $17,280, change $2,880 above baseline.
  assert.equal(r.variableScaledAnnual, 17280);
  assert.equal(r.twelveMonthCost, 182880);
});

test('each seat adds $1,800/yr as a labelled planning assumption', () => {
  const r = computeSimulator({ volumePct: 0, ratePct: 0, seats: 10, scenario: 'renegotiate' });
  assert.equal(r.seatsCost, 18000);
  assert.equal(r.twelveMonthCost, 198000);
  assert.ok(r.assumptions.some((a) => a.includes('planning assumption')));
  assert.ok(r.explanation.includes('planning assumption'));
});

test('invalid scenario defaults to renew and negative seats throw', () => {
  const r = computeSimulator({ scenario: 'bogus' });
  assert.equal(r.selectedScenario, 'renew');
  assert.throws(() => computeSimulator({ seats: -1 }), /seats must be 0 or more/);
});
