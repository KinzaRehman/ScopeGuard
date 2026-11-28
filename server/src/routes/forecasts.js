import { Router } from 'express';
import { listForecastOutputs, runForecast, getRun, listRuns } from '../controllers/forecastsController.js';
import { validateSimulator } from '../middleware/validate.js';
import { requireAuth, requireDealAccess } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireDealAccess);
// Past runs live at /runs: GET /api/forecasts itself is the catalogue of
// the 4 forecast outputs (spec 7.2), so the run list cannot share that path.
router.get('/', listForecastOutputs);
router.get('/runs', listRuns);
router.post('/run', validateSimulator, runForecast);
router.get('/:runId', getRun);
export default router;
