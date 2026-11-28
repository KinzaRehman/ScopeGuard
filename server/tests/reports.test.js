// Reports tests: the 6 canned reports and custom views, against the exact
// demo numbers in scopeguard-reports-forecasts-spec.md section 3.5 / 9.
// These hit the real HTTP app on an ephemeral port, with cookies.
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
  return { cookie: (res.headers.get('set-cookie') || '').split(';')[0], status: res.status };
}
function headers(cookie) { return cookie ? { Cookie: cookie } : {}; }
async function get(path, cookie) { return fetch(`${base}${path}`, { headers: headers(cookie) }); }
async function post(path, cookie, payload) {
  return fetch(`${base}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers(cookie) },
    body: JSON.stringify(payload || {}),
  });
}

test('reports require sign-in (401) and the catalogue lists 6 canned reports', async () => {
  assert.equal((await get('/api/reports')).status, 401);
  const { cookie } = await login('finance@bright.demo');
  const res = await get('/api/reports', cookie);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.reports.length, 6);
});

test('canned report 1: 3 flags, $16,000 flagged, $12,400 at risk, $3,600 agreed', async () => {
  const { cookie } = await login('finance@bright.demo');
  const body = await (await get('/api/reports/at-risk-by-flag-type', cookie)).json();
  assert.equal(body.totals.rowsShown, 3);
  assert.equal(body.totals.totalFlagged, 16000);
  assert.equal(body.totals.totalAtRisk, 12400);
  assert.equal(body.totals.totalAgreedException, 3600);
  const byType = Object.fromEntries(body.groups.map((g) => [g.key, g.subtotals.totalAtRisk]));
  assert.equal(byType['rate-above-contract'], 1200);
  assert.equal(byType['duplicate-one-time-fee'], 11200);
  assert.equal(byType['included-service-billed'], 0);
});

test('canned report 2: $108,200 billed, $92,200 expected, $16,000 gap, by month', async () => {
  const { cookie } = await login('finance@bright.demo');
  const body = await (await get('/api/reports/spend-vs-contract-by-month', cookie)).json();
  assert.equal(body.totals.totalBilled, 108200);
  assert.equal(body.totals.totalExpected, 92200);
  assert.equal(body.totals.totalGap, 16000);
  const byMonth = Object.fromEntries(body.rows.map((r) => [r.month, r.gap]));
  assert.equal(byMonth['Jan 2026'], 0);
  assert.equal(byMonth['Feb 2026'], 0);
  assert.equal(byMonth['Mar 2026'], 3600);
  assert.equal(byMonth['Apr 2026'], 1200);
  assert.equal(byMonth['May 2026'], 11200);
});

test('canned report 3: SLA 94% (47/50), milestones 9/10, no invented milestone names or dates', async () => {
  const { cookie } = await login('finance@bright.demo');
  const body = await (await get('/api/reports/sla-and-milestones', cookie)).json();
  assert.equal(body.totals.slaPct, 94);
  assert.equal(body.totals.slaOnTime, 47);
  assert.equal(body.totals.slaTotal, 50);
  assert.equal(body.totals.milestonesDone, 9);
  assert.equal(body.totals.milestonesTotal, 10);
  assert.ok(!body.rows.some((r) => r.date || r.dueDate));
  assert.match(body.summary, /summary only in the demo/);
});

test('canned report 4: renewal gap $38,000, termination $30,000, switch $210,000, notice by Nov 2, 2026', async () => {
  const { cookie } = await login('finance@bright.demo');
  const body = await (await get('/api/reports/renewal-exposure', cookie)).json();
  assert.equal(body.rows[0].renewalGap, 38000);
  assert.equal(body.rows[0].terminationPenalty, 30000);
  assert.equal(body.totals.switchCost, 210000);
  assert.equal(body.rows[0].noticeBy, '2026-11-02');
});

test('canned report 5: one vendor, $12,400 at risk is 11.5% of billed, $16,000 flagged is 14.8%', async () => {
  const { cookie } = await login('finance@bright.demo');
  const body = await (await get('/api/reports/vendor-overbilling-pattern', cookie)).json();
  assert.equal(body.rows.length, 1);
  assert.equal(body.rows[0].vendor, 'Northside Agency');
  assert.equal(body.rows[0].totalAtRisk, 12400);
  assert.equal(body.rows[0].atRiskPctOfBilled, 11.5);
  assert.equal(body.rows[0].flaggedPctOfBilled, 14.8);
});

test('canned report 6: 3 flags, 1 resolved, 2 open, no invented average resolution time', async () => {
  const { cookie } = await login('finance@bright.demo');
  const body = await (await get('/api/reports/flag-resolution-time', cookie)).json();
  assert.equal(body.totals.flagsFound, 3);
  assert.equal(body.totals.resolved, 1);
  assert.equal(body.totals.open, 2);
  assert.equal(body.totals.averageResolutionDays, null);
  assert.match(body.summary, /no average resolution time/);
});

test('custom view: at risk over $1,000 returns FLAG-02 and FLAG-03 only, sorted, with impact totals', async () => {
  const { cookie } = await login('finance@bright.demo');
  const saved = await post('/api/reports/views', cookie, {
    name: 'At risk over $1,000', object: 'flag', scope: 'private',
    filters: [{ field: 'amountAtRisk', operator: 'greater-than', value: 1000 }],
    columns: ['id', 'type', 'amountAtRisk', 'status'],
    sort: { field: 'amountAtRisk', direction: 'desc' },
  });
  assert.equal(saved.status, 201);
  const view = await saved.json();
  const body = await (await get(`/api/reports/views/${view.viewId}`, cookie)).json();
  assert.deepEqual(body.rows.map((r) => r.id), ['FLAG-03', 'FLAG-02']);
  assert.equal(body.totals.totalAtRisk, 12400);
  assert.ok(body.rows.every((r) => 'amountAtRisk' in r));
});

test('report totals move when a flag is adjusted: FLAG-03 adjusted leaves $1,200 at risk, $11,200 recovered', async () => {
  const { cookie } = await login('finance@bright.demo');
  const review = await post('/api/flags/FLAG-03/review', cookie, { action: 'adjust', note: 'Duplicate removed' });
  assert.equal(review.status, 200);
  const body = await (await get('/api/reports/at-risk-by-flag-type', cookie)).json();
  assert.equal(body.totals.totalAtRisk, 1200);
  assert.equal(body.totals.totalRecovered, 11200);
});

test('viewer masking: same report returns ranges, never exact dollar figures', async () => {
  const { cookie } = await login('viewer@bright.demo');
  const body = await (await get('/api/reports/at-risk-by-flag-type', cookie)).json();
  assert.equal(body.amountRedacted, true);
  assert.equal(body.rows[0].amountAtRisk, null);
  assert.ok(body.rows[0].amountAtRiskRange);
  assert.equal(body.totals.totalAtRisk, null);
  assert.ok(body.totals.totalAtRiskRange);
  // Counts and statuses stay exact.
  assert.equal(body.totals.rowsShown, 3);
});

test('external counterparty cannot see an internal team note in a note report', async () => {
  const { cookie } = await login('counterparty@northside.demo');
  const viewRes = await post('/api/reports/views', cookie, {
    name: 'All notes', object: 'teamNote', scope: 'private',
    filters: [], columns: ['id', 'clause', 'author', 'visibility', 'text'],
  });
  assert.equal(viewRes.status, 201);
  const view = await viewRes.json();
  const body = await (await get(`/api/reports/views/${view.viewId}`, cookie)).json();
  assert.ok(body.rows.length > 0);
  assert.ok(body.rows.every((r) => r.visibility === 'shared'));
  assert.ok(!body.rows.some((r) => r.id === 'note-4' || r.id === 'note-5'));
});

test('external counterparty cannot list views from the other org', async () => {
  const bright = await login('finance@bright.demo');
  const saved = await post('/api/reports/views', bright.cookie, {
    name: 'Bright only', object: 'flag', scope: 'org', filters: [], columns: ['id'],
  });
  assert.equal(saved.status, 201);
  const { cookie } = await login('counterparty@northside.demo');
  const listed = await (await get('/api/reports/objects/flag/views', cookie)).json();
  assert.ok(!listed.views.some((v) => v.name === 'Bright only'));
});

test('viewer cannot save an org-shared view (403), and a bad view is rejected (400)', async () => {
  const { cookie } = await login('viewer@bright.demo');
  const res = await post('/api/reports/views', cookie, {
    name: 'Org view', object: 'flag', scope: 'org', filters: [], columns: ['id'],
  });
  assert.equal(res.status, 403);
  const finance = await login('finance@bright.demo');
  const bad = await post('/api/reports/views', finance.cookie, {
    name: 'Bad', object: 'flag', scope: 'private',
    filters: [{ field: 'nope', operator: 'equals', value: 'x' }], columns: ['id'],
  });
  assert.equal(bad.status, 400);
});

test('a user from an org with no deals gets 403 on reports, never an empty list', async () => {
  const { cookie } = await login('viewer@other.demo');
  assert.equal((await get('/api/reports/at-risk-by-flag-type', cookie)).status, 403);
});
