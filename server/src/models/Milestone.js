import mongoose from 'mongoose';

const milestoneSchema = new mongoose.Schema(
  {
    milestoneId: { type: String, required: true, index: true },
    contractId: { type: String, index: true },
    dealId: { type: String, index: true },
    title: { type: String, required: true },
    status: { type: String, enum: ['done', 'pending'], default: 'pending' },
  },
  { timestamps: true },
);

export const Milestone = mongoose.model('Milestone', milestoneSchema);
export default Milestone;
