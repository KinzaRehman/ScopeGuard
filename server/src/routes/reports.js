import { Router } from 'express';
import { listReports, runReport, listViews, saveView, runSavedView, removeView } from '../controllers/reportsController.js';
import { requireAuth, requireDealAccess } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireDealAccess);
router.get('/', listReports);
router.get('/objects/:object/views', listViews);
router.post('/views', saveView);
router.get('/views/:viewId', runSavedView);
router.delete('/views/:viewId', removeView);
router.get('/:reportId', runReport);
export default router;
