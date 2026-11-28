import mongoose from 'mongoose';

// ReportView: a saved view definition for one report object (spec 6.1).
// The 6 canned reports are code, not documents, so they cannot be edited
// or deleted by a user. A saved view is never visible across orgs.
const filterSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    operator: {
      type: String, required: true,
      enum: ['equals', 'not-equals', 'greater-than', 'less-than', 'contains', 'is-open', 'is-resolved', 'in-date-range'],
    },
    value: mongoose.Schema.Types.Mixed,
  },
  { _id: false },
);

const reportViewSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    object: {
      type: String, required: true,
      enum: ['contract', 'invoice', 'invoiceLine', 'flag', 'teamNote', 'milestone', 'vendor', 'reviewAction', 'kpi'],
    },
    ownerId: { type: String, required: true, index: true },
    orgId: { type: String, required: true, index: true },
    dealId: { type: String, index: true },
    scope: { type: String, required: true, enum: ['private', 'org', 'deal'] },
    filters: { type: [filterSchema], default: [], validate: [(v) => v.length <= 5, 'At most 5 filters'] },
    columns: { type: [String], default: [] },
    sort: { field: String, direction: { type: String, enum: ['asc', 'desc'], default: 'asc' } },
    groupBy: { type: String, default: null },
    isCanned: { type: Boolean, default: false },
  },
  { timestamps: true },
);

reportViewSchema.index({ orgId: 1, object: 1 });
reportViewSchema.index({ ownerId: 1, object: 1 });

export const ReportView = mongoose.model('ReportView', reportViewSchema);
export default ReportView;
