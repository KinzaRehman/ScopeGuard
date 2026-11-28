import mongoose from 'mongoose';

const clauseSchema = new mongoose.Schema(
  { id: { type: String, required: true }, title: String, quote: String },
  { _id: false },
);

const contractSchema = new mongoose.Schema(
  {
    contractId: { type: String, required: true, unique: true, index: true },
    dealId: { type: String, required: true, index: true },
    buyerOrgId: { type: String, index: true },
    sellerOrgId: { type: String, index: true },
    seller: { type: String, required: true },
    buyer: { type: String, required: true },
    title: String,
    termStart: String,
    termEnd: String,
    totalValue: { type: Number, required: true, min: 0 },
    monthlyRetainer: { type: Number, min: 0 },
    terms: {
      retainerMonthly: Number,
      setupFee: Number,
      extraHourRate: Number,
      rateCapPct: Number,
      slaTargetPct: Number,
      terminationPenalty: Number,
      renewalProposal: Number,
    },
    clauses: [clauseSchema],
  },
  { timestamps: true },
);

export const Contract = mongoose.model('Contract', contractSchema);
export default Contract;
