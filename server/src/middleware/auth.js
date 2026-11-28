// Auth middleware. Enforces authentication, roles, deal access and money
// actions on the server. The UI also hides actions, but the server is the
// enforcement point: a direct API call with the wrong role still fails.
import { verifyToken } from '../services/authService.js';
import { findUserById } from '../services/authService.js';
import { authConfig } from '../config/auth.js';
import {
  DEAL_ID, userIsPartyToDeal, canDoMoneyAction,
} from '../services/access.js';

export function getTokenFromRequest(req) {
  const cookieHeader = req.headers?.cookie || '';
  const cookies = Object.fromEntries(
    cookieHeader.split(';').map((p) => {
      const [k, ...v] = p.trim().split('=');
      return [k, v.join('=')];
    }).filter(([k]) => k),
  );
  if (cookies[authConfig.cookieName]) return cookies[authConfig.cookieName];
  const auth = req.headers?.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice('Bearer '.length);
  return null;
}

export function requireAuth(req, res, next) {
  const token = getTokenFromRequest(req);
  if (!token) {
    const err = new Error('Sign in required.');
    err.status = 401;
    return next(err);
  }
  const payload = verifyToken(token);
  if (!payload) {
    const err = new Error('Sign in required. Your session is invalid or has expired.');
    err.status = 401;
    return next(err);
  }
  const user = findUserById(payload.sub);
  if (!user || !user.active) {
    const err = new Error('Sign in required.');
    err.status = 401;
    return next(err);
  }
  req.user = user;
  req.auth = payload;
  return next();
}

// Usage: requireRole('org-admin', 'finance-lead')
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      const err = new Error('You do not have access to do that. Your role does not allow it.');
      err.status = 403;
      return next(err);
    }
    return next();
  };
}

// The user's org must be a party to the deal (default: the demo deal).
// A user from an org with no deals gets 403, never an empty list that
// could be mistaken for "no data".
export function requireDealAccess(req, res, next) {
  const dealId = req.params?.dealId || req.body?.dealId || req.query?.dealId || DEAL_ID;
  if (!userIsPartyToDeal(req.user, dealId)) {
    const err = new Error('You do not have access to this deal. Your organisation is not a party to it.');
    err.status = 403;
    return next(err);
  }
  req.dealId = dealId;
  return next();
}

// Money actions on a flag (approve / dispute / adjust / agreed-exception)
// are Finance Lead and Org Admin only.
export function requireMoneyAction(req, res, next) {
  if (!canDoMoneyAction(req.user)) {
    const err = new Error('Only a Finance Lead or Org Admin can action a flag. Project Managers and Legal Reviewers can comment instead.');
    err.status = 403;
    return next(err);
  }
  return next();
}

export default { getTokenFromRequest, requireAuth, requireRole, requireDealAccess, requireMoneyAction };
