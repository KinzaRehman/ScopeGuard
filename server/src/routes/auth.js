import { Router } from 'express';
import { loginHandler, logoutHandler, meHandler } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
// Login is intentionally public. Logout and /me require a session.
router.post('/login', loginHandler);
router.post('/logout', requireAuth, logoutHandler);
router.get('/me', requireAuth, meHandler);
export default router;
