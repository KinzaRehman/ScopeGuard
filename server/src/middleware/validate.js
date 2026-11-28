export function requireFields(fields) {
  return (req, res, next) => {
    const missing = fields.filter((f) => {
      const v = req.body?.[f];
      return v === undefined || v === null || String(v).trim() === '';
    });
    if (missing.length > 0) {
      const err = new Error(`Missing required field(s): ${missing.join(', ')}`);
      err.status = 400;
      return next(err);
    }
    return next();
  };
}

export function validateReviewAction(req, res, next) {
  const allowed = ['approve', 'dispute', 'adjust', 'agreed-exception'];
  if (!allowed.includes(req.body?.action)) {
    const err = new Error(`action must be one of: ${allowed.join(', ')}`);
    err.status = 400;
    return next(err);
  }
  if (req.body.note !== undefined && typeof req.body.note !== 'string') {
    const err = new Error('note must be a string');
    err.status = 400;
    return next(err);
  }
  return next();
}

export function validateSimulator(req, res, next) {
  const { volumePct, ratePct, seats, scenario } = req.body || {};
  for (const [name, value] of [['volumePct', volumePct], ['ratePct', ratePct], ['seats', seats]]) {
    if (value !== undefined && !Number.isFinite(Number(value))) {
      const err = new Error(`${name} must be a number`);
      err.status = 400;
      return next(err);
    }
  }
  if (seats !== undefined && Number(seats) < 0) {
    const err = new Error('seats must be 0 or more');
    err.status = 400;
    return next(err);
  }
  if (scenario !== undefined && !['renew', 'renegotiate', 'switch'].includes(scenario)) {
    const err = new Error('scenario must be one of: renew, renegotiate, switch');
    err.status = 400;
    return next(err);
  }
  return next();
}

export default { requireFields, validateReviewAction, validateSimulator };
