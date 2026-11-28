// Forecast tests: the 4 multimodal forecast outputs, against the exact
// demo numbers in scopeguard-reports-forecasts-spec.md section 4 / 9.
// These hit the real HTTP app on an ephemeral port, with cookies.
// No watsonx credentials are set in this environment, so every explanation
// here is the deterministic fallback — the forecast must never throw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { resetStore } from '../src/store.js';

const DEMO_PASSWORD = 'Demo1234!';
let base;
let server;

test.before(async () => {
  const app = createApp();
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => { await new Promise((resolve) => server.close(resolve)); });
test.beforeEach(() => { resetStore(); });

async function login(email) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  return { cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
function headers(cookie) { return cookie ? { Cookie: cookie } : {}; }
async function get(path, cookie) { return fetch(`${base}${path}`, { headers: headers(cookie) }); }
async function post(path, cookie, payload) {
  return fetch(`${base}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers(cookie) },
    body: JSON.stringify(payload || {}),
  });
}

test('forecasts require sign-in (401) and the catalogue lists 4 outputs', async () => {
  assert.equal((await get('/api/forecasts')).status, 401);
  const { cookie } = await login('finance@bright.demo');
  const body = await (await get('/api/forecasts', cookie)).json();
  assert.equal(body.outputs.length, 4);
  assert.ok(body.smallSampleWarning.includes('planning signal'));
});

test('baseline forecast: renew $218,000, renegotiate $180,000, switch $210,000, gap $38,000', async () => {
  const { cookie } = await login('finance@bright.demo');
  const res = await post('/api/forecasts/run', cookie, { concerns: [], volumePct: 0, ratePct: 0, seats: 0, scenario: 'renew' });
  assert.equal(res.status, 201);
  const run = await res.json();
  assert.equal(run.outputs.spend.result.renew, 218000);
  assert.equal(run.outputs.spend.result.renegotiate, 180000);
  assert.equal(run.outputs.spend.result.switchYear1, 210000);
  assert.equal(run.outputs.spend.result.renewalGap, 38000);
  assert.equal(run.outputs.renewal.result.renewalGap, 38000);
  assert.equal(run.outputs.renewal.result.terminationPenalty, 30000);
  assert.equal(run.outputs.renewal.confidence, 'High');
});

test('rate-creep concern only: $14,400/yr leakage, labelled Low confidence, one month of evidence', async () => {
  const { cookie } = await login('finance@bright.demo');
  const run = await (await post('/api/forecasts/run', cookie, { concerns: ['rate-creep'] })).json();
  assert.equal(run.outputs.leakage.result.recurringPerYear, 14400);
  assert.equal(run.outputs.leakage.confidence, 'Low');
  assert.match(run.outputs.leakage.confidenceReason, /one month of rate overcharge/);
});

test('duplicate-billing concern only: $0 recurring leakage, $11,200 one-off shown separately', async () => {
  const { cookie } = await login('finance@bright.demo');
  const run = await (await post('/api/forecasts/run', cookie, { concerns: ['duplicate-billing'] })).json();
  assert.equal(run.outputs.leakage.result.recurringPerYear, 0);
  assert.equal(run.outputs.leakage.result.oneOffAtRisk, 11200);
});

test('SLA-miss concern: forecast SLA 94%, 1 point below the 95% target, trend continuation not a statistical model', async () => {
  const { cookie } = await login('finance@bright.demo');
  const run = await (await post('/api/forecasts/run', cookie, { concerns: ['sla-miss'] })).json();
  assert.equal(run.outputs.sla.result.forecastSlaPct, 94);
  assert.equal(run.outputs.sla.result.targetSlaPct, 95);
  assert.equal(run.outputs.sla.result.gapPoints, -1);
  assert.match(run.outputs.sla.explanation, /trend continuation, not a statistical model/);
});

test('no concerns runs on all five concerns and says so', async () => {
  const { cookie } = await login('finance@bright.demo');
  const run = await (await post('/api/forecasts/run', cookie, {})).json();
  assert.equal(run.concerns.length, 5);
  assert.equal(run.inputsSnapshot.concernsLabel, 'All concerns');
});

test('renewal-risk concern: $38,000 gap and $30,000 termination, High baseline / Low slider confidence', async () => {
  const { cookie } = await login('finance@bright.demo');
  const run = await (await post('/api/forecasts/run', cookie, { concerns: ['renewal-risk'], volumePct: 20 })).json();
  assert.equal(run.outputs.renewal.result.renewalGap, 38000);
  assert.equal(run.outputs.renewal.result.terminationPenalty, 30000);
  assert.match(run.outputs.renewal.confidence, /High for baseline figures/);
  assert.match(run.outputs.renewal.confidence, /Low for slider-adjusted figures/);
});

test('cash impact: $108,200 out vs $92,200 expected, $16,000 extra, $12,400 at risk, $3,600 agreed — never $14,400 on top of $218,000', async () => {
  const { cookie } = await login('finance@bright.demo');
  const run = await (await post('/api/forecasts/run', cookie, { concerns: [] })).json();
  const cash = run.outputs.spend.cashImpact;
  assert.equal(cash.billedJanMay, 108200);
  assert.equal(cash.expectedJanMay, 92200);
  assert.equal(cash.extraCashOut, 16000);
  assert.equal(cash.stillAtRisk, 12400);
  assert.equal(cash.agreedException, 3600);
  assert.equal(run.outputs.spend.result.renew, 218000);
  assert.notEqual(run.outputs.spend.result.renew, 218000 + 14400);
});

test('forecast runs are stored: two runs with different concerns create two runs, not an overwrite', async () => {
  const { cookie } = await login('finance@bright.demo');
  const r1 = await (await post('/api/forecasts/run', cookie, { concerns: ['rate-creep'] })).json();
  const r2 = await (await post('/api/forecasts/run', cookie, { concerns: ['sla-miss'] })).json();
  assert.notEqual(r1.runId, r2.runId);
  const listed = await (await get('/api/forecasts/runs', cookie)).json();
  assert.equal(listed.runs.length, 2);
  assert.ok(listed.runs.every((r) => r.inputsSnapshot && r.outputs.spend && r.outputs.leakage && r.outputs.sla && r.outputs.renewal));
  const reread = await (await get(`/api/forecasts/${r1.runId}`, cookie)).json();
  assert.deepEqual(reread.concerns, ['rate-creep']);
});

test('more than 3 concerns and an unknown concern are rejected (400)', async () => {
  const { cookie } = await login('finance@bright.demo');
  const tooMany = await post('/api/forecasts/run', cookie, { concerns: ['rate-creep', 'duplicate-billing', 'sla-miss', 'renewal-risk'] });
  assert.equal(tooMany.status, 400);
  const unknown = await post('/api/forecasts/run', cookie, { concerns: ['aliens'] });
  assert.equal(unknown.status, 400);
});

test('viewer masking: a forecast run returns ranges, never exact dollar figures', async () => {
  const { cookie } = await login('viewer@bright.demo');
  const run = await (await post('/api/forecasts/run', cookie, { concerns: [] })).json();
  assert.equal(run.amountRedacted, true);
  assert.equal(run.outputs.spend.result.renew, null);
  assert.ok(run.outputs.spend.result.renewRange);
  assert.equal(run.outputs.leakage.result.recurringPerYear, null);
  // Confidence and SLA stay exact.
  assert.equal(run.outputs.sla.result.forecastSlaPct, 94);
});

test('every output carries inputs, assumptions, drivers, confidence, and what-would-change-it', async () => {
  const { cookie } = await login('finance@bright.demo');
  const run = await (await post('/api/forecasts/run', cookie, { concerns: [] })).json();
  for (const output of Object.values(run.outputs)) {
    assert.ok(output.inputs, `${output.id} has inputs`);
    assert.ok(Array.isArray(output.assumptions) && output.assumptions.length > 0);
    assert.ok(Array.isArray(output.drivers) && output.drivers.length > 0);
    assert.ok(output.confidence);
    assert.ok(Array.isArray(output.whatWouldChangeIt) && output.whatWouldChangeIt.length > 0);
    assert.ok(output.explanation);
  }
});
