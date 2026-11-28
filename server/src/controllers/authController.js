import { login, cookieOptions } from '../services/authService.js';
import { publicUser } from '../services/access.js';
import { logAudit } from '../store.js';

export function loginHandler(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      const err = new Error('Email and password are required.');
      err.status = 400;
      throw err;
    }
    const { user, token } = login(email, password);
    logAudit({ user, action: 'auth.login', target: user.email, detail: `Signed in as ${user.role} (${user.orgId})` });
    res.cookie('sg_token', token, cookieOptions());
    res.json({ user: publicUser(user), token });
  } catch (err) {
    // Log failed sign-ins without the password, and without saying whether
    // the email exists.
    if (err.status === 401) {
      logAudit({ user: null, action: 'auth.login_failed', target: String(req.body?.email || '').toLowerCase(), detail: 'Failed sign-in attempt' });
    }
    next(err);
  }
}

export function logoutHandler(req, res) {
  if (req.user) {
    logAudit({ user: req.user, action: 'auth.logout', target: req.user.email, detail: 'Signed out' });
  }
  res.clearCookie('sg_token', { ...cookieOptions(), maxAge: 0 });
  res.json({ ok: true });
}

export function meHandler(req, res) {
  res.json({ user: publicUser(req.user) });
}

export default { loginHandler, logoutHandler, meHandler };
