import mongoose from 'mongoose';

const reviewActionSchema = new mongoose.Schema(
  {
    flagId: { type: String, required: true, index: true },
    action: {
      type: String,
      required: true,
      enum: ['approve', 'dispute', 'adjust', 'agreed-exception'],
    },
    note: { type: String, default: '' },
    dealId: { type: String, index: true },
    orgId: { type: String, index: true },
    userId: { type: String, index: true },
  },
  { timestamps: true },
);

export const ReviewAction = mongoose.model('ReviewAction', reviewActionSchema);
export default ReviewAction;
