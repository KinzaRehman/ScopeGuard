import { Router } from 'express';
import { getContractHandler } from '../controllers/contractsController.js';
import { requireAuth, requireDealAccess } from '../middleware/auth.js';

const router = Router();
router.get('/', requireAuth, requireDealAccess, getContractHandler);
export default router;
