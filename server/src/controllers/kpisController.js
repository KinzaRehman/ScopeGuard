import { getKpis } from '../services/contractService.js';

export function getKpisHandler(req, res) {
  res.json(getKpis(req.user));
}

export default { getKpisHandler };
