// Auth service: email + password sign-in, bcrypt verification, JWT issue
// and verify, failed-login lockout. No passwords or tokens are ever logged.
// SSO (Google / IBM App ID OIDC) is documented as the next step, not built.
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authConfig } from '../config/auth.js';
import { getStore, recordFailedLogin, clearFailedLogins, isAccountLocked } from '../store.js';

export function issueToken(user) {
  return jwt.sign(
    { sub: user.userId, email: user.email, orgId: user.orgId, role: user.role },
    authConfig.jwtSecret,
    { expiresIn: authConfig.jwtExpiresSeconds },
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, authConfig.jwtSecret);
  } catch {
    return null;
  }
}

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    // Secure only in production, so local demo over http still works.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: authConfig.jwtExpiresSeconds * 1000,
  };
}

// Returns { user, token } or throws an Error with .status 401 / 429.
export function login(email, password) {
  const store = getStore();
  const normalised = String(email || '').trim().toLowerCase();
  const user = store.users.find((u) => u.email === normalised);
  // Same response time and message whether the email exists or not, so an
  // attacker cannot enumerate accounts. (Timing is not perfectly equalised;
  // the message is.)
  if (!user || !user.active) {
    if (user) recordFailedLogin(user.userId);
    const err = new Error('Invalid email or password.');
    err.status = 401;
    throw err;
  }
  if (isAccountLocked(user)) {
    const err = new Error('This account is temporarily locked after too many failed sign-ins. Try again in 15 minutes.');
    err.status = 429;
    throw err;
  }
  const ok = bcrypt.compareSync(String(password || ''), user.passwordHash);
  if (!ok) {
    recordFailedLogin(user.userId);
    const err = new Error('Invalid email or password.');
    err.status = 401;
    throw err;
  }
  clearFailedLogins(user.userId);
  return { user, token: issueToken(user) };
}

export function findUserById(userId) {
  return getStore().users.find((u) => u.userId === userId) || null;
}

export default { issueToken, verifyToken, cookieOptions, login, findUserById };
