import mongoose from 'mongoose';

// Audit log: who viewed a contract, who actioned a flag, who signed in.
// Org Admins can read their own org's entries. Passwords and tokens are
// never written here.
const auditLogSchema = new mongoose.Schema(
  {
    orgId: { type: String, required: true, index: true },
    userId: { type: String, index: true },
    actorEmail: { type: String, index: true },
    dealId: { type: String, index: true },
    action: { type: String, required: true, index: true },
    target: { type: String, default: '' },
    detail: { type: String, default: '' },
  },
  { timestamps: true },
);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export default AuditLog;
