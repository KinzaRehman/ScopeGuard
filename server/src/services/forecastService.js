// Multimodal forecasts: four outputs built from four data modes at once —
// numeric invoice/spend history, contract text and rules, team notes and
// human context, and performance signals (SLA, milestones, flag patterns).
// Pure functions over the raw store data plus the existing simulator.
// The language model never does the arithmetic; every figure here is
// plain code from the demo contract, invoices, flags and KPIs. See
// files/scopeguard-reports-forecasts-spec.md section 4.
import { computeSimulator, UNCHALLENGED_ANNUAL_COST } from './simulatorService.js';
import { invoiceRows } from './reportsService.js';
import { round2 } from '../utils/money.js';

export const CONCERNS = ['rate-creep', 'duplicate-billing', 'sla-miss', 'renewal-risk', 'scope-creep'];
export const CONCERN_LABELS = {
  'rate-creep': 'Rate creep',
  'duplicate-billing': 'Duplicate billing',
  'sla-miss': 'SLA miss',
  'renewal-risk': 'Renewal risk',
  'scope-creep': 'Scope creep',
};

export function validateConcerns(concerns) {
  if (concerns === undefined || concerns === null) return [];
  if (!Array.isArray(concerns)) throw new Error('concerns must be an array');
  if (concerns.length > 3) throw new Error('Pick at most 3 areas of concern');
  for (const c of concerns) {
    if (!CONCERNS.includes(c)) throw new Error(`Unknown area of concern: ${c}`);
  }
  return [...new Set(concerns)];
}

// inputsSnapshot: the exact inputs used, with each input naming its mode
// and source, so a past run can be re-read without guessing.
function inputsSnapshot(data, sim) {
  const { contract, flags, kpis, invoices } = data || {};
  const openFlags = (flags || []).filter((f) => f.status === 'open' || f.status === 'dispute');
  const invRows = invoiceRows(invoices, flags);
  const billedJanMay = invRows.reduce((s, r) => s + r.billed, 0);
  const expectedJanMay = invRows.reduce((s, r) => s + r.expected, 0);
  return {
    numeric: {
      mode: 'numeric invoice and spend history',
      billedJanMay, expectedJanMay, gapJanMay: round2(billedJanMay - expectedJanMay),
      source: 'Invoices NS-2026-01 to NS-2026-05, Jan to May 2026',
    },
    contract: {
      mode: 'contract text and rules',
      contractedAnnual: sim.baseAnnualCost, renewalProposal: sim.renewalProposal,
      terminationPenalty: sim.terminationPenalty, rateCapPct: contract?.terms?.rateCapPct ?? 3,
      slaTargetPct: contract?.terms?.slaTargetPct ?? 95, extraHourRate: contract?.terms?.extraHourRate ?? 150,
      source: 'Contract clauses 2.1, 2.2, 3.1, 3.3, 6.1, 7.1, 7.2',
    },
    notes: {
      mode: 'team notes and human context',
      note3: 'Note 3 (Bright PM): extra reporting included for Q1 only — resolves FLAG-01',
      note4: 'Note 4 (Northside PM): campaign setup is a one-time fee — FLAG-03 is a duplicate',
      source: 'Team notes on clauses 2.2, 2.4, 3.1, 3.3, 4.2, 5.1',
    },
    performance: {
      mode: 'performance signals',
      slaPct: kpis?.slaPct ?? 94, slaOnTime: kpis?.slaOnTime ?? 47, slaTotal: kpis?.slaTotal ?? 50,
      milestonesDone: kpis?.milestonesDone ?? 9, milestonesTotal: kpis?.milestonesTotal ?? 10,
      openFlags: openFlags.length, flagsFound: (flags || []).length,
      source: 'KPIs Jan to May 2026 and the flag queue',
    },
  };
}

export function computeForecasts(input = {}, data = {}) {
  const concerns = validateConcerns(input.concerns);
  const concernsApplied = concerns.length ? concerns : [...CONCERNS];
  const simInput = {
    volumePct: input.volumePct ?? 0, ratePct: input.ratePct ?? 0,
    seats: input.seats ?? 0, scenario: input.scenario ?? 'renew',
  };
  const sim = computeSimulator(simInput);
  const { flags, kpis, invoices } = data || {};
  const invRows = invoiceRows(invoices, flags);
  const billedJanMay = invRows.reduce((s, r) => s + r.billed, 0);
  const expectedJanMay = invRows.reduce((s, r) => s + r.expected, 0);
  const extraCashOut = round2(billedJanMay - expectedJanMay);
  const flagList = flags || [];
  const openFlags = flagList.filter((f) => f.status === 'open' || f.status === 'dispute');
  const stillAtRisk = openFlags.reduce((s, f) => s + Number(f.amountAtRisk || 0), 0);
  const agreed = flagList.filter((f) => f.status === 'agreed-exception')
    .reduce((s, f) => s + Number(f.billedAmount || 0), 0);
  const rateFlag = flagList.find((f) => f.type === 'rate-above-contract');
  const duplicateFlag = flagList.find((f) => f.type === 'duplicate-one-time-fee');
  const slaPct = kpis?.slaPct ?? 94;
  const slaTarget = kpis?.slaTargetPct ?? 95;
  const slaOnTime = kpis?.slaOnTime ?? 47;
  const slaTotal = kpis?.slaTotal ?? 50;
  const milestonesDone = kpis?.milestonesDone ?? 9;
  const milestonesTotal = kpis?.milestonesTotal ?? 10;
  const sliderAdjusted = simInput.volumePct !== 0 || simInput.ratePct !== 0 || simInput.seats !== 0;
  const inputs = inputsSnapshot(data, sim);
  const assumptions = [
    ...sim.assumptions,
    'Rate creep annualises one month of evidence (April, 40 hours at $180 vs $150): $1,200 x 12 = $14,400 a year.',
    'SLA forecast is a straight trend continuation, not a statistical model.',
  ];

  // Output 1: 12-month spend, with cash impact.
  const spend = {
    id: 'spend-12-month', question: 'What will this deal cost over the next 12 months?',
    concernsApplied,
    result: {
      renew: sim.scenarios.renew.twelveMonthCost,
      renegotiate: sim.scenarios.renegotiate.twelveMonthCost,
      switchYear1: sim.scenarios.switch.twelveMonthCost,
      selectedScenario: simInput.scenario, selectedCost: sim.twelveMonthCost,
      renewalGap: sim.renewalGap,
    },
    cashImpact: {
      billedJanMay, expectedJanMay, extraCashOut,
      stillAtRisk, agreedException: agreed,
      note: 'The $14,400 rate-creep figure is shown as a separate line below and is never added on top of the $218,000 renewal figure.',
      rateCreepIfUnchallengedPerYear: UNCHALLENGED_ANNUAL_COST,
    },
    inputs, assumptions,
    drivers: [
      { driver: 'Renewal proposal', impact: sim.renewalGap, detail: '$218,000 proposed vs $180,000 contracted' },
      { driver: 'Extra-hours volume and rate', impact: sim.variableChange, detail: 'Variable extra-hours cost moves with the sliders' },
      { driver: 'Rate creep if FLAG-02 is left unchallenged', impact: UNCHALLENGED_ANNUAL_COST, detail: '$1,200 a month overcharge, x 12 months, shown separately' },
    ],
    confidence: 'Medium',
    confidenceReason: 'Five months of history, one renewal proposal, one rate example. This is a planning range, not a quote.',
    whatWouldChangeIt: [
      'A new renewal proposal', 'A rate correction after disputing FLAG-02',
      'A change in extra-hours volume', 'A seat change',
    ],
    explanation: `Renewing as proposed costs $${sim.scenarios.renew.twelveMonthCost.toLocaleString('en-US')} for 12 months, $${sim.renewalGap.toLocaleString('en-US')} more than the $${sim.baseAnnualCost.toLocaleString('en-US')} contract. Renegotiating holds it at $${sim.scenarios.renegotiate.twelveMonthCost.toLocaleString('en-US')}. Jan to May cash out was $${billedJanMay.toLocaleString('en-US')} against $${expectedJanMay.toLocaleString('en-US')} expected, $${extraCashOut.toLocaleString('en-US')} extra, of which $${stillAtRisk.toLocaleString('en-US')} is still at risk and $${agreed.toLocaleString('en-US')} was agreed as included.`,
  };

  // Output 2: at-risk / leakage. Only the selected concerns contribute to
  // the recurring total; a duplicate is a one-off, never a recurring figure.
  const leakageParts = [];
  if (concernsApplied.includes('rate-creep')) {
    leakageParts.push({
      concern: 'rate-creep', recurringPerYear: rateFlag && (rateFlag.status === 'open' || rateFlag.status === 'dispute') ? UNCHALLENGED_ANNUAL_COST : 0,
      oneOff: 0, detail: rateFlag ? 'FLAG-02: 40 hours at $180 vs $150, $1,200 overcharge in April' : 'No open rate-creep evidence in the demo',
    });
  }
  if (concernsApplied.includes('duplicate-billing')) {
    leakageParts.push({
      concern: 'duplicate-billing', recurringPerYear: 0, oneOff: duplicateFlag ? Number(duplicateFlag.amountAtRisk || 0) : 0,
      detail: duplicateFlag ? 'FLAG-03: $11,200 setup billed a second time in May — a one-off, $0 recurring until a second duplicate is seen' : 'No open duplicate-billing evidence in the demo',
    });
  }
  if (concernsApplied.includes('scope-creep')) {
    leakageParts.push({
      concern: 'scope-creep', recurringPerYear: 0, oneOff: 0,
      detail: 'FLAG-01 premium support $3,600 was resolved by Note 3 as Q1 included: $0 at risk while Note 3 applies',
    });
  }
  if (concernsApplied.includes('sla-miss')) {
    leakageParts.push({ concern: 'sla-miss', recurringPerYear: 0, oneOff: 0, detail: 'SLA miss carries no direct leakage figure in the demo; it feeds the delivery forecast instead' });
  }
  if (concernsApplied.includes('renewal-risk')) {
    leakageParts.push({ concern: 'renewal-risk', recurringPerYear: 0, oneOff: 0, detail: 'Renewal risk carries no leakage figure; it feeds the renewal-cost forecast instead' });
  }
  const recurringLeakage = leakageParts.reduce((s, p) => s + p.recurringPerYear, 0);
  const leakage = {
    id: 'at-risk-leakage', question: 'How much money is likely to leak next, and from where?',
    concernsApplied,
    result: {
      recurringPerYear: recurringLeakage,
      oneOffAtRisk: duplicateFlag ? Number(duplicateFlag.amountAtRisk || 0) : 0,
      openAtRiskNow: stillAtRisk, parts: leakageParts,
    },
    inputs, assumptions,
    drivers: [
      { driver: 'Rate creep', impact: concernsApplied.includes('rate-creep') ? UNCHALLENGED_ANNUAL_COST : 0, detail: 'The only recurring driver in the demo' },
      { driver: 'Duplicate billing', impact: 0, detail: 'One-off, high amount; $0 recurring on current evidence' },
      { driver: 'Scope creep', impact: 0, detail: 'No open amount in the demo after FLAG-01' },
    ],
    confidence: 'Low',
    confidenceReason: 'The $14,400 figure annualises one month of rate overcharge (April, 40 hours). Medium confidence that rate creep is the main recurring risk, because it is the only recurring pattern in the data.',
    whatWouldChangeIt: [
      'Disputing FLAG-02 (removes the $14,400)', 'Adjusting FLAG-03 (removes the duplicate, already a one-off)',
      'A second duplicate', 'A new rate rise above the 3% cap',
    ],
    explanation: concernsApplied.includes('rate-creep')
      ? `Recurring leakage is $${recurringLeakage.toLocaleString('en-US')} per year from rate creep only, because FLAG-02 is a monthly rate pattern and FLAG-03 is a one-off duplicate. Duplicate billing is $0 recurring on current evidence.`
      : 'Rate creep was not selected, so no recurring leakage figure is shown for it. Duplicate billing is $0 recurring on current evidence.',
  };

  // Output 3: SLA and delivery.
  const neededOnTime = Math.ceil((slaTarget / 100) * 50);
  const sla = {
    id: 'sla-delivery', question: 'Will delivery stay on target?',
    concernsApplied,
    result: {
      forecastSlaPct: slaPct, targetSlaPct: slaTarget, gapPoints: round2(slaPct - slaTarget),
      onTime: slaOnTime, total: slaTotal, milestonesDone, milestonesTotal,
      onTimeNeededNext50: neededOnTime,
    },
    inputs, assumptions,
    drivers: [
      { driver: 'Late deliverables', impact: slaTotal - slaOnTime, detail: `${slaTotal - slaOnTime} late in 5 months` },
      { driver: 'Milestone miss', impact: milestonesTotal - milestonesDone, detail: `${milestonesTotal - milestonesDone} of ${milestonesTotal} milestones missed` },
      { driver: 'Open flags', impact: 0, detail: 'No delivery impact in the demo: both open flags are money flags' },
    ],
    confidence: 'Low to Medium',
    confidenceReason: 'Fifty deliverables is a small sample, and the demo has no delivery dates per milestone beyond the Jan to May window, so no per-month SLA trend is invented.',
    whatWouldChangeIt: [
      'The next month of on-time delivery', 'A milestone recovery', 'A delivery flag appearing',
    ],
    explanation: `If the current rate continues, forecast SLA is ${slaPct}%, ${round2(slaTarget - slaPct)} point${slaTarget - slaPct === 1 ? '' : 's'} below the ${slaTarget}% target. To reach ${slaTarget}% over the next 50 deliverables, ${neededOnTime} would need to be on time, against ${slaOnTime} in the last 50. This is a straight trend continuation, not a statistical model.`,
  };

  // Output 4: renewal cost.
  const renewal = {
    id: 'renewal-cost', question: 'What does each renewal choice cost?',
    concernsApplied,
    result: {
      renew: sim.scenarios.renew.twelveMonthCost,
      renegotiate: sim.scenarios.renegotiate.twelveMonthCost,
      switchYear1: sim.scenarios.switch.twelveMonthCost,
      renewalGap: sim.renewalGap, terminationPenalty: sim.terminationPenalty,
      autoRenewDate: '2027-01-01', noticeBy: '2026-11-02',
      rateCreepWarningPerYear: UNCHALLENGED_ANNUAL_COST,
    },
    inputs, assumptions,
    drivers: [
      { driver: 'Renewal proposal', impact: sim.renewalGap, detail: '$218,000 proposed vs $180,000 contracted' },
      { driver: 'Termination penalty', impact: sim.terminationPenalty, detail: '$30,000, year 1 only for switch' },
      { driver: 'Extra-hours volume and rate', impact: sim.variableChange, detail: 'Sliders move the variable portion only' },
    ],
    confidence: sliderAdjusted ? 'Low for slider-adjusted figures; High for baseline figures' : 'High',
    confidenceReason: 'The three baseline figures are arithmetic from contract figures on file, not estimates. Slider-adjusted figures are planning assumptions, so confidence in them is Low.',
    whatWouldChangeIt: [
      'A revised renewal proposal', 'A negotiated rate',
      'A decision to give notice before 2 November 2026', 'A change in seats or volume',
    ],
    explanation: `Renew $${sim.scenarios.renew.twelveMonthCost.toLocaleString('en-US')}, renegotiate $${sim.scenarios.renegotiate.twelveMonthCost.toLocaleString('en-US')}, switch $${sim.scenarios.switch.twelveMonthCost.toLocaleString('en-US')} in year 1. Renewal gap $${sim.renewalGap.toLocaleString('en-US')}. The $14,400 rate-creep figure is a separate warning under renegotiate, not added to the renewal figure.`,
  };

  return {
    concerns: concernsApplied,
    concernsLabel: concerns.length ? concerns.map((c) => CONCERN_LABELS[c]).join(', ') : 'All concerns',
    inputs: simInput,
    outputs: { spend, leakage, sla, renewal },
    smallSampleWarning: 'The demo has 5 months, 9 invoice lines, and 3 flags. Any forecast from it is a planning signal, not a prediction. Confidence is Medium at best, Low where a pattern has only one example.',
  };
}

export default { CONCERNS, CONCERN_LABELS, validateConcerns, computeForecasts };
