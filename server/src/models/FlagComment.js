import mongoose from 'mongoose';

// A comment on a flag. Visibility follows the same rule as TeamNote:
// internal (own org/team only) or shared (both deal parties). External
// counterparties may only post shared comments, never internal ones.
const flagCommentSchema = new mongoose.Schema(
  {
    commentId: { type: String, required: true, unique: true, index: true },
    flagId: { type: String, required: true, index: true },
    dealId: { type: String, required: true, index: true },
    orgId: { type: String, required: true, index: true },
    authorUserId: { type: String, required: true },
    authorName: { type: String, required: true },
    visibility: { type: String, enum: ['internal', 'shared'], default: 'shared', index: true },
    text: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

export const FlagComment = mongoose.model('FlagComment', flagCommentSchema);
export default FlagComment;
