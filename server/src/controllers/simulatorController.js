import { computeSimulator } from '../services/simulatorService.js';
import { redactSimulator } from '../services/access.js';

export function runSimulator(req, res, next) {
  try {
    const result = computeSimulator(req.body || {});
    // Viewer / External roles see ranges, not exact dollar amounts.
    res.json(redactSimulator(req.user, result));
  } catch (err) {
    err.status = 400;
    next(err);
  }
}

export default { runSimulator };
