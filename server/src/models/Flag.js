import mongoose from 'mongoose';

const flagSchema = new mongoose.Schema(
  {
    flagId: { type: String, required: true, unique: true, index: true },
    type: { type: String, required: true },
    title: String,
    clause: String,
    clauseQuote: String,
    noteRef: String,
    invoiceId: { type: String, index: true },
    invoiceLine: Number,
    quantity: Number,
    billedAmount: { type: Number, required: true },
    expectedAmount: { type: Number, required: true },
    amountAtRisk: { type: Number, required: true, min: 0 },
    math: String,
    confidence: { type: String, enum: ['high', 'medium', 'low'], default: 'high' },
    status: {
      type: String,
      enum: ['open', 'approve', 'dispute', 'adjust', 'agreed-exception'],
      default: 'open',
    },
    suggestedAction: String,
    contractId: { type: String, index: true },
    dealId: { type: String, index: true },
    // Org that raised / owns the flag's deal side. Flags are deal-scoped;
    // both deal parties can see shared flags, with amounts redacted for
    // Viewer and External roles (see services/access.js).
  },
  { timestamps: true },
);

export const Flag = mongoose.model('Flag', flagSchema);
export default Flag;
