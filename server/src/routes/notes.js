import { Router } from 'express';
import { listNotes, createNote } from '../controllers/notesController.js';
import { requireFields } from '../middleware/validate.js';
import { requireAuth, requireDealAccess, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireDealAccess);
router.get('/', listNotes);
// Viewers and External counterparties cannot create notes (403).
router.post('/', requireRole('org-admin', 'finance-lead', 'pm', 'legal'), requireFields(['clause', 'text']), createNote);
export default router;
