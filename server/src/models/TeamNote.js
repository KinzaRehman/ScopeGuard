import mongoose from 'mongoose';

const teamNoteSchema = new mongoose.Schema(
  {
    noteId: { type: String, required: true, index: true },
    contractId: { type: String, required: true, index: true },
    dealId: { type: String, index: true },
    orgId: { type: String, required: true, index: true },
    // internal: own org/team only. shared: both deal parties can see it.
    // Shared notes are the only ones a counterparty ever sees.
    visibility: { type: String, enum: ['internal', 'shared'], default: 'shared', index: true },
    clause: { type: String, required: true },
    author: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

export const TeamNote = mongoose.model('TeamNote', teamNoteSchema);
export default TeamNote;
