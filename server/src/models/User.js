import mongoose from 'mongoose';

// Roles, least privilege. See README for the full matrix.
// - org-admin: manage users/teams, all org deals, org settings, audit log
// - finance-lead: view invoices/flags, approve/dispute/adjust flags, see amounts
// - pm: scope validation, milestones, notes, simulator, comment on flags;
//   cannot approve payment (money) actions
// - legal: view contract/notes/flags, comment; cannot approve/dispute money actions
// - viewer: read-only, dollar amounts redacted
// - external: only the shared deal workspace, only shared notes/flags,
//   no internal notes, no other deals, no org-internal data
export const ROLES = ['org-admin', 'finance-lead', 'pm', 'legal', 'viewer', 'external'];

export const ROLE_LABELS = {
  'org-admin': 'Org Admin',
  'finance-lead': 'Finance Lead',
  pm: 'Project Manager',
  legal: 'Legal Reviewer',
  viewer: 'Viewer / Auditor',
  external: 'External Counterparty',
};

const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    // bcrypt hash only. Plaintext passwords are never stored or logged.
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true },
    orgId: { type: String, required: true, index: true },
    role: { type: String, required: true, enum: ROLES },
    teams: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    failedLogins: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);
export default User;
