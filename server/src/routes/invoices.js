import { Router } from 'express';
import { listInvoices } from '../controllers/invoicesController.js';
import { requireAuth, requireDealAccess } from '../middleware/auth.js';

const router = Router();
router.get('/', requireAuth, requireDealAccess, listInvoices);
export default router;
