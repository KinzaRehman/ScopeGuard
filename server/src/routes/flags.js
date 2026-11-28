import { Router } from 'express';
import { listFlags, getFlagHandler, reviewFlag, listFlagComments, addFlagCommentHandler } from '../controllers/flagsController.js';
import { validateReviewAction } from '../middleware/validate.js';
import { requireAuth, requireDealAccess, requireMoneyAction } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireDealAccess);
router.get('/', listFlags);
router.get('/:id', getFlagHandler);
router.get('/:id/comments', listFlagComments);
router.post('/:id/comments', addFlagCommentHandler);
// Money actions only: Finance Lead and Org Admin. PM / Legal get 403.
router.post('/:id/review', validateReviewAction, requireMoneyAction, reviewFlag);
export default router;
