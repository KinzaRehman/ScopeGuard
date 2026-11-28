import { Router } from 'express';
import { explainFlagHandler } from '../controllers/explainController.js';
import { requireAuth, requireDealAccess } from '../middleware/auth.js';

const router = Router();
router.get('/:flagId', requireAuth, requireDealAccess, explainFlagHandler);
export default router;
