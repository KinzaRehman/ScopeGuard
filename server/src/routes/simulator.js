import { Router } from 'express';
import { runSimulator } from '../controllers/simulatorController.js';
import { validateSimulator } from '../middleware/validate.js';
import { requireAuth, requireDealAccess } from '../middleware/auth.js';

const router = Router();
router.post('/', requireAuth, requireDealAccess, validateSimulator, runSimulator);
export default router;
