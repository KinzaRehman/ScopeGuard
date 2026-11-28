// Simulator: pure function. No figures are invented here; the inputs come
// from the demo contract and dataset.
// Base contracted annual cost $180,000. Renewal proposal $218,000.
// Termination penalty $30,000 (2 months retainer, Clause 7.2).
// Variable extra-hours base $14,400/yr, annualised from $6,000 of extra hours
// at the $150 contract rate in 5 months ($6,000 / 5 x 12).
// Unchallenged FLAG-02 pattern: $1,200 overcharge x 12 = $14,400/yr, which
// is the same $14,400 figure by coincidence, and is reported separately.
//
// How the sliders work: the $218,000 renewal proposal and the $180,000
// renegotiated / switch base already include the baseline variable
// extra-hours cost of $14,400/yr. Volume and rate sliders therefore add
// only the change above baseline: variableScaled - $14,400. At 0% / 0% the
// change is $0, so renew is exactly $218,000, renegotiate exactly $180,000
// and switch exactly $180,000 + $30,000 = $210,000 in year 1.
//
// Seats: each extra seat is a labelled planning assumption of $1,800/yr
// (12 hrs x $150/hr). It is an assumption, not a contract figure.

import { formatMoney, round2 } from '../utils/money.js';

export const BASE_ANNUAL_COST = 180000;
export const RENEWAL_PROPOSAL = 218000;
export const RENEWAL_GAP = 38000;
export const TERMINATION_PENALTY = 30000;
export const VARIABLE_BASE_ANNUAL = 14400;
export const UNCHALLENGED_ANNUAL_COST = 14400;
// Planning assumption, not a contract figure: 12 hrs x $150/hr per seat/yr.
export const SEAT_COST_PER_YEAR = 1800;

export const SCENARIOS = ['renew', 'renegotiate', 'switch'];

export function computeSimulator(input = {}) {
  const volumePct = Number(input.volumePct ?? 0);
  const ratePct = Number(input.ratePct ?? 0);
  const seats = Number(input.seats ?? 0);
  const scenario = SCENARIOS.includes(input.scenario) ? input.scenario : 'renew';

  if (!Number.isFinite(volumePct) || !Number.isFinite(ratePct) || !Number.isFinite(seats)) {
    throw new Error('volumePct, ratePct and seats must be numbers');
  }
  if (seats < 0) throw new Error('seats must be 0 or more');

  const variableScaled = round2(
    VARIABLE_BASE_ANNUAL * (1 + volumePct / 100) * (1 + ratePct / 100),
  );
  const variableChange = round2(variableScaled - VARIABLE_BASE_ANNUAL);
  // Planning assumption: each extra seat costs $1,800/yr (12 hrs x $150/hr).
  const seatsCost = round2(seats * SEAT_COST_PER_YEAR);

  const scenarios = {
    renew: {
      label: 'Renew as proposed',
      twelveMonthCost: round2(RENEWAL_PROPOSAL + variableChange + seatsCost),
      base: RENEWAL_PROPOSAL,
    },
    renegotiate: {
      label: 'Renegotiate at current rates',
      twelveMonthCost: round2(BASE_ANNUAL_COST + variableChange + seatsCost),
      base: BASE_ANNUAL_COST,
    },
    switch: {
      label: 'Switch vendor (year 1)',
      twelveMonthCost: round2(BASE_ANNUAL_COST + TERMINATION_PENALTY + variableChange + seatsCost),
      base: BASE_ANNUAL_COST,
      terminationPenalty: TERMINATION_PENALTY,
    },
  };

  const selected = scenarios[scenario];
  const twelveMonthCost = selected.twelveMonthCost;

  const explanationParts = [
    `Renewing as proposed costs ${formatMoney(scenarios.renew.twelveMonthCost)} for 12 months, which is ${formatMoney(RENEWAL_GAP)} more than the current ${formatMoney(BASE_ANNUAL_COST)} contract.`,
    `Renegotiating at current rates holds the cost at ${formatMoney(scenarios.renegotiate.twelveMonthCost)} and removes the unchallenged overcharge pattern, worth ${formatMoney(UNCHALLENGED_ANNUAL_COST)} a year if the $1,200 monthly overcharge is left alone.`,
    `Switching costs ${formatMoney(scenarios.switch.twelveMonthCost)} in year 1, including the ${formatMoney(TERMINATION_PENALTY)} termination penalty (2 months retainer, Clause 7.2).`,
  ];
  if (volumePct !== 0 || ratePct !== 0) {
    explanationParts.push(
      `With volume ${volumePct}% and rate ${ratePct}%, the variable extra-hours cost moves from ${formatMoney(VARIABLE_BASE_ANNUAL)} to ${formatMoney(variableScaled)} a year, a change of ${formatMoney(variableChange)}.`,
    );
  }
  if (seats !== 0) {
    explanationParts.push(
      `Seats add ${formatMoney(seatsCost)} as a planning assumption (${seats} seats x ${formatMoney(SEAT_COST_PER_YEAR)} a year, 12 hrs x $150/hr each).`,
    );
  }
  explanationParts.push(
    `Your selected scenario, ${scenario}, costs ${formatMoney(twelveMonthCost)} for 12 months.`,
  );

  return {
    inputs: { volumePct, ratePct, seats, scenario },
    baseAnnualCost: BASE_ANNUAL_COST,
    renewalProposal: RENEWAL_PROPOSAL,
    renewalGap: RENEWAL_GAP,
    terminationPenalty: TERMINATION_PENALTY,
    unchallengedAnnualCost: UNCHALLENGED_ANNUAL_COST,
    unchallengedCostPerYear: UNCHALLENGED_ANNUAL_COST,
    variableBaseAnnual: VARIABLE_BASE_ANNUAL,
    variableScaledAnnual: variableScaled,
    variableChange,
    seatsCost,
    seatCostPerYear: SEAT_COST_PER_YEAR,
    scenarios,
    selectedScenario: scenario,
    twelveMonthCost,
    explanation: explanationParts.join(' '),
    assumptions: [
      'Each extra seat is a planning assumption of $1,800/yr (12 hrs x $150/hr), not a contract figure.',
      'The $218,000 renewal proposal and the $180,000 renegotiated base already include the baseline variable extra-hours cost of $14,400/yr; sliders add only the change above baseline.',
      'Switch cost is year 1 only and includes the $30,000 termination penalty.',
    ],
  };
}

export default { computeSimulator };
