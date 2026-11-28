import { Router } from 'express';
import { getKpisHandler } from '../controllers/kpisController.js';
import { requireAuth, requireDealAccess } from '../middleware/auth.js';

const router = Router();
router.get('/', requireAuth, requireDealAccess, getKpisHandler);
export default router;
