import mongoose from 'mongoose';

// An Organization is the tenant. Every Contract, Invoice, Flag, TeamNote,
// Milestone, ReviewAction and AuditLog entry is scoped to an org (and, for
// deal data, to a Deal). A user belongs to exactly one Organization.
const organizationSchema = new mongoose.Schema(
  {
    orgId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['buyer', 'seller', 'other'], required: true },
  },
  { timestamps: true },
);

export const Organization = mongoose.model('Organization', organizationSchema);
export default Organization;
