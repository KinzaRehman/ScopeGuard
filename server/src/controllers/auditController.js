import { getAuditLogForOrg } from '../store.js';
import { logAudit } from '../store.js';

// Org Admin only, scoped to the admin's own org. Admins never see another
// org's audit entries.
export function listAuditLog(req, res) {
  const entries = getAuditLogForOrg(req.user.orgId);
  res.json(entries);
  logAudit({ user: req.user, action: 'audit.view', target: req.user.orgId, detail: `Viewed ${entries.length} audit entries` });
}

export default { listAuditLog };
