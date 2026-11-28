import { getNotes } from '../services/contractService.js';
import { addNote, logAudit } from '../store.js';
import { isMongoConnected } from '../config/db.js';
import { TeamNote } from '../models/TeamNote.js';

export function listNotes(req, res) {
  // Visibility-filtered: internal notes only for their own org.
  res.json(getNotes(req.user));
}

export async function createNote(req, res, next) {
  try {
    const note = addNote({
      author: req.body.author || req.user.name,
      clause: req.body.clause,
      text: req.body.text,
      visibility: req.body.visibility,
      orgId: req.user.orgId,
      authorUserId: req.user.userId,
    });
    logAudit({ user: req.user, action: 'note.create', target: note.id, detail: `${note.visibility} note on Clause ${note.clause}` });
    if (isMongoConnected()) {
      try {
        await TeamNote.create({
          noteId: note.id,
          contractId: 'contract-northside-bright-2026',
          dealId: note.dealId,
          orgId: note.orgId,
          visibility: note.visibility,
          clause: note.clause,
          author: note.author,
          text: note.text,
        });
      } catch (err) {
        console.log('Could not persist note to MongoDB:', err.message);
      }
    }
    res.status(201).json(note);
  } catch (err) {
    next(err);
  }
}

export default { listNotes, createNote };
