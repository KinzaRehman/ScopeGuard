import { getFlags, getFlagById, getRawFlagById, getKpis } from '../services/contractService.js';
import { applyReview, logAudit, addFlagComment, getFlagComments } from '../store.js';
import { isMongoConnected } from '../config/db.js';
import { ReviewAction } from '../models/ReviewAction.js';
import { Flag } from '../models/Flag.js';
import { FlagComment } from '../models/FlagComment.js';
import { visibleItems, canComment } from '../services/access.js';

export function listFlags(req, res) {
  res.json(getFlags(req.user));
}

export function getFlagHandler(req, res, next) {
  const flag = getFlagById(req.params.id, req.user);
  if (!flag) {
    const err = new Error(`Flag not found: ${req.params.id}`);
    err.status = 404;
    return next(err);
  }
  return res.json(flag);
}

export async function reviewFlag(req, res, next) {
  try {
    const { action, note } = req.body;
    // Server-side role check is in the route (requireMoneyAction); the
    // raw flag is used here so the review is recorded on real amounts.
    const raw = getRawFlagById(req.params.id);
    if (!raw) {
      const err = new Error(`Flag not found: ${req.params.id}`);
      err.status = 404;
      return next(err);
    }
    const result = applyReview(req.params.id, action, note, req.user);
    logAudit({ user: req.user, action: 'flag.review', target: req.params.id, detail: `${action}${note ? `: ${note}` : ''}` });
    if (isMongoConnected()) {
      try {
        await ReviewAction.create({ flagId: req.params.id, action, note: note || '', dealId: raw.dealId, orgId: req.user.orgId, userId: req.user.userId });
        await Flag.updateOne(
          { flagId: req.params.id },
          { $set: { status: action } },
        );
      } catch (err) {
        console.log('Could not persist review action to MongoDB:', err.message);
      }
    }
    res.json({ flag: result.flag, kpis: getKpis(req.user) });
  } catch (err) {
    next(err);
  }
}

export function listFlagComments(req, res, next) {
  const flag = getFlagById(req.params.id, req.user);
  if (!flag) {
    const err = new Error(`Flag not found: ${req.params.id}`);
    err.status = 404;
    return next(err);
  }
  // Comments follow the same visibility rule as notes: internal comments
  // only for their own org, shared comments for both deal parties.
  res.json(visibleItems(req.user, getFlagComments(req.params.id)));
}

export async function addFlagCommentHandler(req, res, next) {
  try {
    const flag = getRawFlagById(req.params.id);
    if (!flag) {
      const err = new Error(`Flag not found: ${req.params.id}`);
      err.status = 404;
      return next(err);
    }
    if (!canComment(req.user)) {
      const err = new Error('Your role cannot comment on flags.');
      err.status = 403;
      return next(err);
    }
    const { text, visibility } = req.body || {};
    if (!text || !String(text).trim()) {
      const err = new Error('Comment text is required.');
      err.status = 400;
      return next(err);
    }
    // External counterparties may only post shared comments, never internal.
    if (req.user.role === 'external' && visibility === 'internal') {
      const err = new Error('External counterparties can only post shared comments.');
      err.status = 403;
      return next(err);
    }
    const comment = addFlagComment({
      flagId: req.params.id,
      text: String(text).trim(),
      visibility: visibility === 'shared' ? 'shared' : 'internal',
      user: req.user,
    });
    logAudit({ user: req.user, action: 'flag.comment', target: req.params.id, detail: `${comment.visibility} comment` });
    if (isMongoConnected()) {
      try {
        await FlagComment.create({ ...comment });
      } catch (err) {
        console.log('Could not persist flag comment to MongoDB:', err.message);
      }
    }
    res.status(201).json(comment);
  } catch (err) {
    next(err);
  }
}

export default { listFlags, getFlagHandler, reviewFlag, listFlagComments, addFlagCommentHandler };
