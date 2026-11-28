import { getRawFlagById } from '../services/contractService.js';
import { explainFlag, isGraniteConfigured } from '../services/graniteService.js';
import { amountsRedactedFor } from '../services/access.js';

export async function explainFlagHandler(req, res, next) {
  try {
    const flag = getRawFlagById(req.params.flagId);
    if (!flag) {
      const err = new Error(`Flag not found: ${req.params.flagId}`);
      err.status = 404;
      return next(err);
    }
    const result = await explainFlag(flag);
    let explanation = result.explanation;
    let amountRedacted = false;
    // Viewer / External roles never receive exact dollar amounts, even in
    // a Granite explanation: mask them.
    if (amountsRedactedFor(req.user)) {
      explanation = explanation.replace(/\$[\d,]+(\.\d{2})?/g, '[amount hidden]');
      amountRedacted = true;
    }
    res.json({
      flagId: flag.id,
      explanation,
      source: result.source,
      graniteConfigured: isGraniteConfigured(),
      amountRedacted,
    });
  } catch (err) {
    next(err);
  }
}

export default { explainFlagHandler };
