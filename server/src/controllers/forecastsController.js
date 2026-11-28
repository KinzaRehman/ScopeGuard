// Forecasts controllers. All endpoints require sign-in and deal access.
// A forecast run is stored (in-memory in demo mode, MongoDB when
// connected) so past runs can be re-read and compared. Dollar amounts are
// masked for Viewer / External roles via the same ranges as the simulator.
import { getStore, computeKpis, logAudit, addForecastRun, getForecastRun, getForecastRunsForOrg } from '../store.js';
import { isMongoConnected } from '../config/db.js';
import { ForecastRun } from '../models/ForecastRun.js';
import { getNotes } from '../services/contractService.js';
import { computeForecasts, validateConcerns, CONCERNS, CONCERN_LABELS } from '../services/forecastService.js';
import { DEAL_ID, amountRange } from '../services/access.js';

function forecastData(user) {
  const store = getStore();
  return {
    contract: store.contract,
    invoices: store.invoices,
    flags: store.flags,
    notes: getNotes(user),
    milestones: store.milestones,
    kpis: computeKpis(),
    reviewActions: store.reviewActions,
  };
}

// Deep money masking for Viewer / External roles: every numeric money
// field in a forecast run becomes null plus a range bucket. Counts, SLA,
// milestones, confidence and what-would-change-it stay exact.
const FORECAST_MONEY_KEYS = new Set([
  'renew', 'renegotiate', 'switchYear1', 'selectedCost', 'renewalGap',
  'terminationPenalty', 'billedJanMay', 'expectedJanMay', 'extraCashOut',
  'stillAtRisk', 'agreedException', 'rateCreepIfUnchallengedPerYear',
  'recurringPerYear', 'oneOffAtRisk', 'openAtRiskNow', 'impact',
  'twelveMonthCost', 'base', 'renewalProposal', 'baseAnnualCost',
  'unchallengedAnnualCost', 'variableScaledAnnual', 'variableChange', 'seatsCost',
]);
function maskMoneyDeep(value) {
  if (Array.isArray(value)) return value.map(maskMoneyDeep);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, v] of Object.entries(value)) {
      if (FORECAST_MONEY_KEYS.has(key) && typeof v === 'number') {
        out[key] = null;
        out[`${key}Range`] = amountRange(v);
      } else {
        out[key] = maskMoneyDeep(v);
      }
    }
    return out;
  }
  return value;
}

function maskForecastRun(run, user) {
  if (!user || (user.role !== 'viewer' && user.role !== 'external')) return run;
  const out = maskMoneyDeep(JSON.parse(JSON.stringify(run)));
  out.amountRedacted = true;
  return out;
}

export function listForecastOutputs(req, res) {
  const baseline = computeForecasts({}, forecastData(req.user));
  res.json({
    dealId: DEAL_ID,
    concerns: CONCERNS.map((c) => ({ id: c, label: CONCERN_LABELS[c] })),
    outputs: Object.values(baseline.outputs).map((o) => ({
      id: o.id, question: o.question, confidence: o.confidence,
      result: o.result, explanation: o.explanation,
    })),
    smallSampleWarning: baseline.smallSampleWarning,
  });
}

export async function runForecast(req, res, next) {
  try {
    const concerns = validateConcerns(req.body?.concerns);
    const result = computeForecasts(
      {
        concerns,
        volumePct: req.body?.volumePct ?? 0,
        ratePct: req.body?.ratePct ?? 0,
        seats: req.body?.seats ?? 0,
        scenario: req.body?.scenario ?? 'renew',
      },
      forecastData(req.user),
    );
    const run = addForecastRun({
      dealId: DEAL_ID, orgId: req.user.orgId, userId: req.user.userId,
      concerns: result.concerns, outputs: result.outputs,
      inputsSnapshot: { inputs: result.inputs, concernsLabel: result.concernsLabel, smallSampleWarning: result.smallSampleWarning },
    });
    logAudit({ user: req.user, action: 'forecast.run', target: run.runId, detail: `concerns: ${result.concernsLabel}` });
    if (isMongoConnected()) {
      try { await ForecastRun.create({ ...run }); } catch (err) { console.log('Could not persist forecast run to MongoDB:', err.message); }
    }
    res.status(201).json(maskForecastRun({ ...run, smallSampleWarning: result.smallSampleWarning }, req.user));
  } catch (err) {
    err.status = err.status || 400;
    next(err);
  }
}

export function getRun(req, res, next) {
  const run = getForecastRun(req.params.runId);
  if (!run) {
    const err = new Error(`Forecast run not found: ${req.params.runId}`); err.status = 404; return next(err);
  }
  if (run.orgId !== req.user.orgId) {
    const err = new Error('You do not have access to this forecast run.'); err.status = 403; return next(err);
  }
  res.json(maskForecastRun(run, req.user));
}

export function listRuns(req, res) {
  const dealId = req.query?.dealId || DEAL_ID;
  res.json({ runs: getForecastRunsForOrg(req.user.orgId, dealId).map((r) => maskForecastRun(r, req.user)) });
}

export default { listForecastOutputs, runForecast, getRun, listRuns };
