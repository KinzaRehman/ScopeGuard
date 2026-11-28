import { getInvoices } from '../services/contractService.js';

export function listInvoices(req, res) {
  res.json(getInvoices(req.user));
}

export default { listInvoices };
