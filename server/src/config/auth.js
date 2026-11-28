// Auth configuration. Demo-ready, not production SSO.
// JWT is signed with JWT_SECRET when set; in demo mode a fixed dev secret is
// used and the server logs a warning. Never use the dev secret in production.
import { env } from './env.js';

export const authConfig = {
  jwtSecret: process.env.JWT_SECRET || 'scopeguard-demo-dev-secret-do-not-use-in-production',
  jwtExpiresSeconds: 60 * 60, // 1 hour access token
  cookieName: 'sg_token',
  // Lockout: 5 failed logins for one email within 15 minutes locks it for 15 minutes.
  maxFailedLogins: 5,
  failedLoginWindowMs: 15 * 60 * 1000,
  lockoutMs: 15 * 60 * 1000,
  // Demo-only accounts all share this password. It is a demo credential only,
  // listed in the README as demo-only, and is hashed at seed time. It must
  // never be used for a real account, and real deployments must set
  // JWT_SECRET and create real users with their own passwords.
  demoPassword: 'Demo1234!',
};

export function isDevJwtSecret() {
  return !process.env.JWT_SECRET;
}

// Password rules for any account created through the app (demo accounts
// already meet them): at least 8 characters, at least one letter and one digit.
export function passwordMeetsRules(password) {
  if (typeof password !== 'string') return false;
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

export default authConfig;
