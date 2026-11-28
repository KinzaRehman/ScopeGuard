import mongoose from 'mongoose';

const invoiceLineSchema = new mongoose.Schema(
  {
    line: Number,
    description: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    unit: String,
    unitPrice: { type: Number, required: true },
    lineTotal: { type: Number, required: true },
    clause: String,
    status: String,
  },
  { _id: false },
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceId: { type: String, required: true, unique: true, index: true },
    date: String,
    seller: String,
    buyer: String,
    contractId: { type: String, index: true },
    dealId: { type: String, index: true },
    buyerOrgId: { type: String, index: true },
    sellerOrgId: { type: String, index: true },
    lines: [invoiceLineSchema],
  },
  { timestamps: true },
);

export const Invoice = mongoose.model('Invoice', invoiceSchema);
export default Invoice;
