// Access control: tenancy, roles, visibility, redaction.
// Enforced in middleware AND in query scoping, never only in the UI.
// A Deal is shared between exactly two orgs (buyer + seller). A user only
// sees deals their org is a party to.
import bcrypt from 'bcryptjs';
import { authConfig } from '../config/auth.js';

export const DEAL_ID = 'deal-northside-bright-2026';
export const CONTRACT_ID = 'contract-northside-bright-2026';

export const ORGS = [
  { orgId: 'org-bright', name: 'Bright Retail', type: 'buyer' },
  { orgId: 'org-northside', name: 'Northside Agency', type: 'seller' },
  // No deals: used to prove tenant isolation (this org sees nothing).
  { orgId: 'org-other', name: 'Other Corp', type: 'other' },
];

export const DEALS = [
  {
    dealId: DEAL_ID,
    name: 'Northside Agency x Bright Retail: Marketing SOW 2026',
    contractId: CONTRACT_ID,
    buyerOrgId: 'org-bright',
    sellerOrgId: 'org-northside',
  },
];

// Demo accounts. Password is the demo-only password from config/auth.js,
// hashed at seed time. These are demo credentials only, listed in the
// README as demo-only. Never use them for a real account.
export const DEMO_USERS = [
  // Bright Retail (buyer)
  { userId: 'user-bright-admin', email: 'admin@bright.demo', name: 'Amina Bright', orgId: 'org-bright', role: 'org-admin', teams: ['Finance', 'Legal', 'PM', 'Operations'] },
  { userId: 'user-bright-finance', email: 'finance@bright.demo', name: 'Farah Finance', orgId: 'org-bright', role: 'finance-lead', teams: ['Finance'] },
  { userId: 'user-bright-pm', email: 'pm@bright.demo', name: 'Priya Shah', orgId: 'org-bright', role: 'pm', teams: ['PM'] },
  { userId: 'user-bright-legal', email: 'legal@bright.demo', name: 'Lena Ortiz', orgId: 'org-bright', role: 'legal', teams: ['Legal'] },
  { userId: 'user-bright-viewer', email: 'viewer@bright.demo', name: 'Vic Reed', orgId: 'org-bright', role: 'viewer', teams: ['Operations'] },
  // Northside Agency (seller)
  { userId: 'user-northside-admin', email: 'admin@northside.demo', name: 'Noor Khan', orgId: 'org-northside', role: 'org-admin', teams: ['Finance', 'Legal', 'PM', 'Operations'] },
  { userId: 'user-northside-finance', email: 'finance@northside.demo', name: 'Felix Grant', orgId: 'org-northside', role: 'finance-lead', teams: ['Finance'] },
  { userId: 'user-northside-pm', email: 'pm@northside.demo', name: 'Maya Chen', orgId: 'org-northside', role: 'pm', teams: ['PM'] },
  // External counterparty: a Northside contact with shared-deal-only access.
  { userId: 'user-northside-external', email: 'counterparty@northside.demo', name: 'Omar Hale', orgId: 'org-northside', role: 'external', teams: [] },
  // Other Corp: no deals at all. Proves tenant isolation.
  { userId: 'user-other-viewer', email: 'viewer@other.demo', name: 'Uma Patel', orgId: 'org-other', role: 'viewer', teams: ['Operations'] },
];

export function orgById(orgId) {
  return ORGS.find((o) => o.orgId === orgId) || null;
}

export function dealById(dealId) {
  return DEALS.find((d) => d.dealId === dealId) || null;
}

export function dealsForOrg(orgId) {
  return DEALS.filter((d) => d.buyerOrgId === orgId || d.sellerOrgId === orgId);
}

export function userIsPartyToDeal(user, dealId) {
  if (!user || !dealId) return false;
  const deal = dealById(dealId);
  if (!deal) return false;
  return deal.buyerOrgId === user.orgId || deal.sellerOrgId === user.orgId;
}

// --- Roles -----------------------------------------------------------------
// Money actions (approve / dispute / adjust / agreed-exception on a flag)
// may only be done by Org Admin and Finance Lead. PMs and Legal Reviewers
// may comment, never action money. Viewers and External are read-only.
export const MONEY_ROLES = ['org-admin', 'finance-lead'];
export const COMMENT_ROLES = ['org-admin', 'finance-lead', 'pm', 'legal', 'external'];
export const NOTE_ROLES = ['org-admin', 'finance-lead', 'pm', 'legal'];

export function canDoMoneyAction(user) {
  return !!user && MONEY_ROLES.includes(user.role);
}
export function canComment(user) {
  return !!user && COMMENT_ROLES.includes(user.role);
}
export function canCreateNote(user) {
  return !!user && NOTE_ROLES.includes(user.role);
}
export function isAdmin(user) {
  return !!user && user.role === 'org-admin';
}
// Viewer and External see dollar amounts redacted.
export function amountsRedactedFor(user) {
  return !!user && (user.role === 'viewer' || user.role === 'external');
}

// --- Visibility ------------------------------------------------------------
// A note/comment is visible to a user when it is shared and the user's org
// is a party to the deal, or when it is internal and it belongs to the
// user's own org. Internal notes never leak across orgs, even via the API.
export function canSeeItem(user, item) {
  if (!user || !item) return false;
  if (item.visibility === 'shared') {
    return userIsPartyToDeal(user, item.dealId || DEAL_ID);
  }
  // External counterparties see shared items only, never internal notes,
  // even ones from their own org.
  if (user.role === 'external') return false;
  return item.orgId === user.orgId;
}

export function visibleItems(user, items) {
  return (items || []).filter((item) => canSeeItem(user, item));
}

// --- Redaction -------------------------------------------------------------
// Dollar amounts are replaced with a range bucket for Viewer / External
// roles. Counts, SLA and milestones are not money, so they stay exact.
export function amountRange(amount) {
  const n = Number(amount || 0);
  if (n <= 0) return '$0';
  if (n < 1000) return 'Under $1,000';
  if (n < 5000) return '$1,000–$5,000';
  if (n < 15000) return '$5,000–$15,000';
  return '$15,000 or more';
}

function redactMoneyFields(obj, fields) {
  const out = { ...obj, amountRedacted: true };
  for (const f of fields) {
    if (out[f] !== undefined && out[f] !== null) {
      out[`${f}Range`] = amountRange(out[f]);
      out[f] = null;
    }
  }
  return out;
}

export function redactFlag(user, flag) {
  if (!amountsRedactedFor(user)) return flag;
  // The math string itself contains the exact figures, so it must be
  // masked too. The clause quote stays: it is contract text, not invoice data.
  const out = redactMoneyFields(flag, ['billedAmount', 'expectedAmount', 'amountAtRisk']);
  out.math = 'Exact amounts are hidden for your role. The clause, invoice line, and suggested action are shown.';
  return out;
}

export function redactInvoice(user, invoice) {
  if (!amountsRedactedFor(user)) return invoice;
  return {
    ...invoice,
    amountRedacted: true,
    lines: (invoice.lines || []).map((line) => {
      const out = { ...line };
      if (out.unitPrice !== undefined) { out.unitPriceRange = amountRange(out.unitPrice); out.unitPrice = null; }
      if (out.lineTotal !== undefined) { out.lineTotalRange = amountRange(out.lineTotal); out.lineTotal = null; }
      return out;
    }),
  };
}

export function redactKpis(user, kpis) {
  if (!amountsRedactedFor(user)) return kpis;
  return redactMoneyFields(kpis, ['totalBilled', 'totalExpected', 'gap', 'totalAtRisk', 'stillAtRisk', 'recovered', 'recoveredViaAdjustment']);
}

export function redactSimulator(user, result) {
  if (!amountsRedactedFor(user)) return result;
  const out = { ...result, amountRedacted: true };
  for (const key of ['twelveMonthCost', 'renewalGap', 'renewalProposal', 'baseAnnualCost', 'unchallengedAnnualCost', 'unchallengedCostPerYear', 'terminationPenalty', 'variableScaledAnnual']) {
    if (out[key] !== undefined) { out[`${key}Range`] = amountRange(out[key]); out[key] = null; }
  }
  if (out.scenarios) {
    out.scenarios = Object.fromEntries(
      Object.entries(out.scenarios).map(([k, v]) => [k, { ...v, twelveMonthCostRange: amountRange(v.twelveMonthCost), twelveMonthCost: null, baseRange: amountRange(v.base), base: null }]),
    );
  }
  return out;
}

// Public-safe user shape: never return a password hash.
export function publicUser(user) {
  if (!user) return null;
  const org = orgById(user.orgId);
  return {
    userId: user.userId,
    email: user.email,
    name: user.name,
    orgId: user.orgId,
    orgName: org ? org.name : user.orgId,
    role: user.role,
    teams: user.teams || [],
    deals: dealsForOrg(user.orgId).map((d) => d.dealId),
  };
}

// Hash the demo passwords at seed time (bcrypt, cost 10). The plaintext
// demo password lives only in config/auth.js as a demo-only constant.
export function seedUsersWithHashes() {
  return DEMO_USERS.map((u) => ({
    ...u,
    passwordHash: bcrypt.hashSync(authConfig.demoPassword, 10),
    active: true,
    failedLogins: 0,
    lockedUntil: null,
  }));
}

export default {
  DEAL_ID, CONTRACT_ID, ORGS, DEALS, DEMO_USERS,
  orgById, dealById, dealsForOrg, userIsPartyToDeal,
  MONEY_ROLES, COMMENT_ROLES, NOTE_ROLES,
  canDoMoneyAction, canComment, canCreateNote, isAdmin, amountsRedactedFor,
  canSeeItem, visibleItems, amountRange,
  redactFlag, redactInvoice, redactKpis, redactSimulator, publicUser,
  seedUsersWithHashes,
};
