import { Router } from 'express';
import { listAuditLog } from '../controllers/auditController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.get('/', requireAuth, requireRole('org-admin'), listAuditLog);
export default router;
