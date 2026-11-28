import mongoose from 'mongoose';

// A Deal (workspace) is shared between exactly two orgs: one buyer, one
// seller. A user only sees deals their org is a party to. In the demo there
// is one deal: Bright Retail (buyer) x Northside Agency (seller).
const dealSchema = new mongoose.Schema(
  {
    dealId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    contractId: { type: String, required: true, index: true },
    buyerOrgId: { type: String, required: true, index: true },
    sellerOrgId: { type: String, required: true, index: true },
  },
  { timestamps: true },
);

export const Deal = mongoose.model('Deal', dealSchema);
export default Deal;
