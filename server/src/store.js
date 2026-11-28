// In-memory store. This is the source of truth in demo mode (no MongoDB).
// When MongoDB is connected, review actions are also persisted there and
// re-applied on startup; the in-memory state still serves every request.
//
// Tenancy: the store also holds Organizations, Users (bcrypt hashes, seeded
// once at module load), the Deal, the audit log, and flag comments. Every
// Contract / Invoice / Flag / TeamNote / Milestone / ReviewAction is scoped
// to the demo deal, and every note/comment carries a visibility:
// internal (own org only) or shared (both deal parties).
import { seed, flatLines } from './services/demoData.js';
import { runFlagEngine } from './services/flagEngine.js';
import { round2 } from './utils/money.js';
import {
  ORGS, DEALS, DEAL_ID, seedUsersWithHashes,
} from './services/access.js';
import { authConfig } from './config/auth.js';

// Hash demo passwords once, at module load, not on every store reset.
const SEEDED_USERS = seedUsersWithHashes();

// Demo note visibility + owning org, from the note author in the demo data.
// Shared notes are the only ones a counterparty ever sees. Note 3 (Q1
// included) must be shared: it is what resolves FLAG-01 instantly.
const NOTE_VISIBILITY = {
  'note-1': { visibility: 'shared', orgId: 'org-northside' },
  'note-2': { visibility: 'shared', orgId: 'org-bright' },
  'note-3': { visibility: 'shared', orgId: 'org-bright' },
  'note-4': { visibility: 'internal', orgId: 'org-northside' },
  'note-5': { visibility: 'internal', orgId: 'org-bright' },
  'note-6': { visibility: 'shared', orgId: 'org-northside' },
};

let state = null;

export function initStore() {
  if (state) return state;
  const data = seed();
  const engine = runFlagEngine({
    lines: flatLines(),
    terms: data.contract.terms,
    notes: data.notes,
  });
  const notes = data.notes.map((n) => ({
    ...n,
    dealId: DEAL_ID,
    orgId: (NOTE_VISIBILITY[n.id] || {}).orgId || 'org-bright',
    visibility: (NOTE_VISIBILITY[n.id] || {}).visibility || 'internal',
  }));
  state = {
    contract: { ...data.contract, dealId: DEAL_ID, buyerOrgId: 'org-bright', sellerOrgId: 'org-northside' },
    notes,
    invoices: data.invoices.map((inv) => ({
      ...inv, dealId: DEAL_ID, buyerOrgId: 'org-bright', sellerOrgId: 'org-northside',
    })),
    milestones: data.milestones.map((m) => ({ ...m, dealId: DEAL_ID })),
    kpiBase: data.kpiBase,
    flags: engine.flags.map((f) => ({ ...f, dealId: DEAL_ID })),
    reviewActions: [],
    totals: {
      totalBilled: engine.totalBilled,
      totalExpected: engine.totalExpected,
      gap: engine.gap,
      totalAtRisk: engine.totalAtRisk,
    },
    orgs: JSON.parse(JSON.stringify(ORGS)),
    deals: JSON.parse(JSON.stringify(DEALS)),
    // Deep copy so tests can mutate failed-login state without touching the seed.
    users: JSON.parse(JSON.stringify(SEEDED_USERS)),
    auditLog: [],
    flagComments: [],
    loginAttempts: {}, // userId -> [timestamps of failed logins]
    reportViews: [], // saved custom views (ReportView shape, in-memory in demo mode)
    forecastRuns: [], // recorded forecast runs (ForecastRun shape, in-memory)
  };
  return state;
}

export function getStore() {
  return state || initStore();
}

export function resetStore() {
  state = null;
  return initStore();
}

export function getFlag(id) {
  return getStore().flags.find((f) => f.id === id) || null;
}

export function applyReview(flagId, action, note, actor) {
  const store = getStore();
  const flag = store.flags.find((f) => f.id === flagId);
  if (!flag) return null;
  flag.status = action;
  const record = {
    flagId,
    action,
    note: note || '',
    createdAt: new Date().toISOString(),
    dealId: DEAL_ID,
    orgId: actor ? actor.orgId : null,
    userId: actor ? actor.userId : null,
  };
  store.reviewActions.push(record);
  return { flag, record };
}

export function addNote({ author, clause, text, visibility, orgId, authorUserId }) {
  const store = getStore();
  const note = {
    id: `note-${store.notes.length + 1}`,
    clause,
    author,
    text,
    // Privacy default: internal unless the author explicitly shares it.
    visibility: visibility === 'shared' ? 'shared' : 'internal',
    orgId: orgId || 'org-bright',
    dealId: DEAL_ID,
    authorUserId: authorUserId || null,
  };
  store.notes.push(note);
  return note;
}

// --- Failed-login lockout (in-memory, per user) ------------------------------
export function recordFailedLogin(userId) {
  const store = getStore();
  const now = Date.now();
  const attempts = (store.loginAttempts[userId] || []).filter(
    (t) => now - t < authConfig.failedLoginWindowMs,
  );
  attempts.push(now);
  store.loginAttempts[userId] = attempts;
  const user = store.users.find((u) => u.userId === userId);
  if (user) {
    user.failedLogins = attempts.length;
    if (attempts.length >= authConfig.maxFailedLogins) {
      user.lockedUntil = new Date(now + authConfig.lockoutMs).toISOString();
    }
  }
}

export function clearFailedLogins(userId) {
  const store = getStore();
  store.loginAttempts[userId] = [];
  const user = store.users.find((u) => u.userId === userId);
  if (user) {
    user.failedLogins = 0;
    user.lockedUntil = null;
  }
}

export function isAccountLocked(user) {
  if (!user || !user.lockedUntil) return false;
  return new Date(user.lockedUntil).getTime() > Date.now();
}

// --- Audit log ----------------------------------------------------------------
export function logAudit({ user, dealId, action, target, detail }) {
  const store = getStore();
  const entry = {
    id: `audit-${store.auditLog.length + 1}`,
    orgId: user ? user.orgId : null,
    userId: user ? user.userId : null,
    actorEmail: user ? user.email : null,
    dealId: dealId || DEAL_ID,
    action,
    target: target || '',
    detail: detail || '',
    createdAt: new Date().toISOString(),
  };
  store.auditLog.push(entry);
  // Persist to MongoDB when connected, best effort, never blocking.
  // (Imported lazily to keep the store free of a hard DB dependency.)
  import('./models/AuditLog.js').then(({ AuditLog }) => {
    import('./config/db.js').then(({ isMongoConnected }) => {
      if (isMongoConnected()) {
        AuditLog.create(entry).catch(() => {});
      }
    }).catch(() => {});
  }).catch(() => {});
  return entry;
}

export function getAuditLogForOrg(orgId) {
  return getStore().auditLog.filter((e) => e.orgId === orgId);
}

// --- Flag comments ------------------------------------------------------------
export function addFlagComment({ flagId, text, visibility, user }) {
  const store = getStore();
  const comment = {
    commentId: `comment-${store.flagComments.length + 1}`,
    flagId,
    dealId: DEAL_ID,
    orgId: user.orgId,
    authorUserId: user.userId,
    authorName: user.name,
    visibility: visibility === 'shared' ? 'shared' : 'internal',
    text,
    createdAt: new Date().toISOString(),
  };
  store.flagComments.push(comment);
  return comment;
}

export function getFlagComments(flagId) {
  return getStore().flagComments.filter((c) => c.flagId === flagId);
}

// --- Saved report views ------------------------------------------------------
// A view is visible to its owner, or to anyone in the same org when shared
// at org scope, or to both deal parties at deal scope. Never across orgs.
export function addReportView(view) {
  const store = getStore();
  const saved = {
    ...view,
    viewId: `view-${store.reportViews.length + 1}-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.reportViews.push(saved);
  return saved;
}

export function getReportViewsFor(user, object) {
  const store = getStore();
  return store.reportViews.filter((v) => {
    if (object && v.object !== object) return false;
    if (v.scope === 'private') return v.ownerId === user.userId;
    if (v.scope === 'org') return v.orgId === user.orgId;
    if (v.scope === 'deal') return v.dealId === DEAL_ID; // both deal parties; requireDealAccess already enforces party status
    return false;
  });
}

export function getReportView(viewId) {
  return getStore().reportViews.find((v) => v.viewId === viewId) || null;
}

export function deleteReportView(viewId) {
  const store = getStore();
  const idx = store.reportViews.findIndex((v) => v.viewId === viewId);
  if (idx === -1) return false;
  store.reportViews.splice(idx, 1);
  return true;
}

// --- Forecast runs -----------------------------------------------------------
export function addForecastRun(run) {
  const store = getStore();
  const saved = {
    ...run,
    runId: `run-${store.forecastRuns.length + 1}-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
  };
  store.forecastRuns.push(saved);
  return saved;
}

export function getForecastRun(runId) {
  return getStore().forecastRuns.find((r) => r.runId === runId) || null;
}

export function getForecastRunsForOrg(orgId, dealId) {
  return getStore().forecastRuns
    .filter((r) => r.orgId === orgId && (!dealId || r.dealId === dealId))
    .slice().reverse();
}

export function computeKpis() {
  const store = getStore();
  const { kpiBase, flags, totals } = store;
  const slaPct = round2((kpiBase.slaOnTime / kpiBase.slaTotal) * 100);
  const flagsFound = flags.length;
  const flagsResolved = flags.filter((f) => f.status !== 'open').length;
  const stillAtRisk = flags
    .filter((f) => f.status === 'open' || f.status === 'dispute')
    .reduce((s, f) => s + Number(f.amountAtRisk || 0), 0);
  const recovered = flags
    .filter((f) => f.status === 'adjust')
    .reduce((s, f) => s + Number(f.amountAtRisk || 0), 0);
  const spendPct = round2((totals.totalBilled / totals.totalExpected) * 100);
  return {
    slaPct,
    slaOnTime: kpiBase.slaOnTime,
    slaTotal: kpiBase.slaTotal,
    slaTargetPct: kpiBase.slaTargetPct,
    milestonesDone: kpiBase.milestonesDone,
    milestonesTotal: kpiBase.milestonesTotal,
    milestones: `${kpiBase.milestonesDone}/${kpiBase.milestonesTotal}`,
    totalBilled: totals.totalBilled,
    totalExpected: totals.totalExpected,
    gap: totals.gap,
    spendPct,
    spendVsExpectedPct: spendPct,
    flagsFound,
    flagsResolved,
    flagsOpen: flagsFound - flagsResolved,
    totalAtRisk: totals.totalAtRisk,
    stillAtRisk,
    recovered,
    recoveredViaAdjustment: recovered,
  };
}

export default {
  initStore, getStore, resetStore, getFlag, applyReview, addNote,
  recordFailedLogin, clearFailedLogins, isAccountLocked,
  logAudit, getAuditLogForOrg, addFlagComment, getFlagComments, computeKpis,
  addReportView, getReportViewsFor, getReportView, deleteReportView,
  addForecastRun, getForecastRun, getForecastRunsForOrg,
};
