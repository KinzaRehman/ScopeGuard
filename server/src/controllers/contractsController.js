import { getContract } from '../services/contractService.js';
import { logAudit } from '../store.js';

export function getContractHandler(req, res) {
  logAudit({ user: req.user, action: 'contract.view', target: 'contract-northside-bright-2026', detail: 'Viewed the contract' });
  res.json(getContract(req.user));
}

export default { getContractHandler };
