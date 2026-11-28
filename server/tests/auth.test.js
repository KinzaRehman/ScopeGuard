// Auth, multi-tenancy, roles, and privacy tests. These hit the real HTTP
// app on an ephemeral port, with cookies, exactly like a browser would.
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

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test.beforeEach(() => {
  resetStore();
});

async function login(email, password = DEMO_PASSWORD) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = res.headers.get('set-cookie') || '';
  const body = await res.json().catch(() => ({}));
  return { res, body, cookie: setCookie.split(';')[0] };
}

function withCookie(cookie) {
  return cookie ? { Cookie: cookie } : {};
}

async function get(path, cookie) {
  return fetch(`${base}${path}`, { headers: withCookie(cookie) });
}

async function post(path, cookie, payload) {
  return fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...withCookie(cookie) },
    body: JSON.stringify(payload || {}),
  });
}

test('health stays public, but deal data requires sign-in (401)', async () => {
  assert.equal((await get('/api/health')).status, 200);
  assert.equal((await get('/api/flags')).status, 401);
  assert.equal((await get('/api/contract')).status, 401);
  assert.equal((await get('/api/kpis')).status, 401);
  assert.equal((await get('/api/invoices')).status, 401);
  assert.equal((await get('/api/notes')).status, 401);
  assert.equal((await post('/api/simulator', null, { scenario: 'renew' })).status, 401);
});

test('bad password and unknown email both fail with 401', async () => {
  const bad = await login('finance@bright.demo', 'WrongPass1');
  assert.equal(bad.res.status, 401);
  const unknown = await login('nobody@bright.demo');
  assert.equal(unknown.res.status, 401);
});

test('login sets an httpOnly cookie and /me returns the signed-in user', async () => {
  const { res, body, cookie } = await login('finance@bright.demo');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('set-cookie') || '', /sg_token=.+;.*HttpOnly/i);
  assert.equal(body.user.email, 'finance@bright.demo');
  assert.equal(body.user.role, 'finance-lead');
  assert.equal(body.user.orgName, 'Bright Retail');
  assert.deepEqual(body.user.teams, ['Finance']);
  const me = await get('/api/auth/me', cookie);
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.email, 'finance@bright.demo');
});

test('a tampered JWT is rejected with 401', async () => {
  const { body } = await login('finance@bright.demo');
  const tampered = `${body.token.slice(0, -2)}xx`;
  const res = await fetch(`${base}/api/flags`, {
    headers: { Authorization: `Bearer ${tampered}` },
  });
  assert.equal(res.status, 401);
});

test('tenant isolation: an org with no deals gets 403, never data', async () => {
  const { cookie } = await login('viewer@other.demo');
  assert.equal((await get('/api/contract', cookie)).status, 403);
  assert.equal((await get('/api/flags', cookie)).status, 403);
  assert.equal((await get('/api/invoices', cookie)).status, 403);
  assert.equal((await get('/api/kpis', cookie)).status, 403);
});

test('role checks: Viewer, PM, Legal and External cannot action a flag (403); Finance Lead can', async () => {
  for (const email of ['viewer@bright.demo', 'pm@bright.demo', 'legal@bright.demo', 'counterparty@northside.demo']) {
    const { cookie } = await login(email);
    const res = await post('/api/flags/FLAG-02/review', cookie, { action: 'dispute' });
    assert.equal(res.status, 403, `${email} should get 403`);
  }
  const { cookie } = await login('finance@bright.demo');
  const ok = await post('/api/flags/FLAG-02/review', cookie, { action: 'dispute', note: 'Rate is above contract.' });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).flag.status, 'dispute');
});

test('demo numbers stay exact for a privileged role', async () => {
  const { cookie } = await login('finance@bright.demo');
  const kpis = await (await get('/api/kpis', cookie)).json();
  assert.equal(kpis.totalBilled, 108200);
  assert.equal(kpis.totalExpected, 92200);
  assert.equal(kpis.gap, 16000);
  assert.equal(kpis.totalAtRisk, 12400);
  const flags = await (await get('/api/flags', cookie)).json();
  assert.equal(flags.length, 3);
  assert.equal(flags[1].amountAtRisk, 1200);
  assert.equal(flags[2].amountAtRisk, 11200);
});

test('privacy: internal notes never leak across orgs', async () => {
  const bright = await login('finance@bright.demo');
  const brightNotes = await (await get('/api/notes', bright.cookie)).json();
  const brightIds = brightNotes.map((n) => n.id);
  assert.ok(brightIds.includes('note-5'), 'Bright sees its own internal note-5');
  assert.ok(!brightIds.includes('note-4'), 'Bright must NOT see Northside internal note-4');
  assert.ok(brightIds.includes('note-3'), 'Bright sees shared note-3');

  const north = await login('finance@northside.demo');
  const northNotes = await (await get('/api/notes', north.cookie)).json();
  const northIds = northNotes.map((n) => n.id);
  assert.ok(northIds.includes('note-4'), 'Northside sees its own internal note-4');
  assert.ok(!northIds.includes('note-5'), 'Northside must NOT see Bright internal note-5');

  const ext = await login('counterparty@northside.demo');
  const extNotes = await (await get('/api/notes', ext.cookie)).json();
  assert.deepEqual(extNotes.map((n) => n.id).sort(), ['note-1', 'note-2', 'note-3', 'note-6']);
});

test('privacy: Viewer sees dollar amounts redacted, Finance sees exact amounts', async () => {
  const viewer = await login('viewer@bright.demo');
  const flags = await (await get('/api/flags', viewer.cookie)).json();
  assert.equal(flags[1].amountAtRisk, null);
  assert.equal(flags[1].amountRedacted, true);
  assert.equal(flags[1].amountAtRiskRange, '$1,000–$5,000');
  const kpis = await (await get('/api/kpis', viewer.cookie)).json();
  assert.equal(kpis.totalBilled, null);
  assert.equal(kpis.totalAtRisk, null);
  assert.equal(kpis.totalAtRiskRange, '$5,000–$15,000');
  // Non-money KPIs stay exact for everyone.
  assert.equal(kpis.slaPct, 94);
  assert.equal(kpis.milestonesDone, 9);
});

test('lockout: 5 failed sign-ins lock the account (429), even with the right password', async () => {
  for (let i = 0; i < 5; i++) {
    assert.equal((await login('pm@bright.demo', 'WrongPass1')).res.status, 401);
  }
  const locked = await login('pm@bright.demo');
  assert.equal(locked.res.status, 429);
});

test('audit log: Org Admin can read it, Finance Lead cannot', async () => {
  const admin = await login('admin@bright.demo');
  const res = await get('/api/audit-log', admin.cookie);
  assert.equal(res.status, 200);
  const entries = await res.json();
  assert.ok(entries.some((e) => e.action === 'auth.login'));
  const finance = await login('finance@bright.demo');
  assert.equal((await get('/api/audit-log', finance.cookie)).status, 403);
});

test('flag comments follow the same visibility rule as notes', async () => {
  const ext = await login('counterparty@northside.demo');
  const internal = await post('/api/flags/FLAG-02/comments', ext.cookie, { text: 'Internal?', visibility: 'internal' });
  assert.equal(internal.status, 403);
  const shared = await post('/api/flags/FLAG-02/comments', ext.cookie, { text: 'We will check this rate.', visibility: 'shared' });
  assert.equal(shared.status, 201);

  const pm = await login('pm@bright.demo');
  const pmComment = await post('/api/flags/FLAG-02/comments', pm.cookie, { text: 'Checking with finance.', visibility: 'internal' });
  assert.equal(pmComment.status, 201);

  // Bright sees the shared comment and its own internal comment.
  const brightComments = await (await get('/api/flags/FLAG-02/comments', pm.cookie)).json();
  assert.ok(brightComments.some((c) => c.text === 'We will check this rate.'));
  assert.ok(brightComments.some((c) => c.text === 'Checking with finance.'));
  // Northside sees the shared comment but NOT Bright's internal comment.
  const north = await login('finance@northside.demo');
  const northComments = await (await get('/api/flags/FLAG-02/comments', north.cookie)).json();
  assert.ok(northComments.some((c) => c.text === 'We will check this rate.'));
  assert.ok(!northComments.some((c) => c.text === 'Checking with finance.'));

  const viewer = await login('viewer@bright.demo');
  assert.equal((await post('/api/flags/FLAG-02/comments', viewer.cookie, { text: 'Hi', visibility: 'shared' })).status, 403);
});

test('notes: Viewer and External cannot create them; PM can', async () => {
  const viewer = await login('viewer@bright.demo');
  assert.equal((await post('/api/notes', viewer.cookie, { clause: '3.1', text: 'x' })).status, 403);
  const ext = await login('counterparty@northside.demo');
  assert.equal((await post('/api/notes', ext.cookie, { clause: '3.1', text: 'x' })).status, 403);
  const pm = await login('pm@bright.demo');
  const created = await post('/api/notes', pm.cookie, { clause: '3.1', text: 'Agreed in writing.', visibility: 'shared' });
  assert.equal(created.status, 201);
  assert.equal((await created.json()).visibility, 'shared');
});

test('logout clears the session cookie', async () => {
  const { cookie } = await login('finance@bright.demo');
  const res = await post('/api/auth/logout', cookie, {});
  assert.equal(res.status, 200);
  assert.match(res.headers.get('set-cookie') || '', /sg_token=;/);
});
