import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Seo from '../components/Seo.jsx'
import Loading from '../components/Loading.jsx'
import { api } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { formatAmount, formatUSD } from '../lib/format.js'

const BASE = 180000
const RENEWAL = 218000
const TERMINATION = 30000
const PER_SEAT = 1800

function localModel({ volumePct, ratePct, seats, scenario }) {
  const modelled = Math.round(BASE * (1 + volumePct / 100) * (1 + ratePct / 100) + seats * PER_SEAT)
  const renewalGap = RENEWAL - BASE
  const switchingCost = modelled + TERMINATION
  const twelveMonth = scenario === 'switch' ? switchingCost : scenario === 'renew' ? RENEWAL : modelled
  return { modelled, renewalGap, switchingCost, twelveMonth, base: BASE, renewalProposal: RENEWAL, termination: TERMINATION, unchallengedYearly: 14400, perSeatPerYear: PER_SEAT }
}

export default function Simulator() {
  const { amountsRedacted } = useAuth()
  const location = useLocation()
  useEffect(() => {
    if (location.pathname === '/forecasts') {
      document.getElementById('forecasts')?.scrollIntoView()
    }
  }, [location.pathname])
  const [volumePct, setVolumePct] = useState(20)
  const [ratePct, setRatePct] = useState(5)
  const [seats, setSeats] = useState(10)
  const [scenario, setScenario] = useState('renew')
  const [serverResult, setServerResult] = useState(null)
  const [serverError, setServerError] = useState(false)
  const [loading, setLoading] = useState(false)
  // Forecasts (spec section 4): the same sliders and scenario feed four
  // outputs built from invoice history, contract rules, team notes, and
  // performance signals. No concern checked means all five concerns.
  const [concerns, setConcerns] = useState([])
  const [forecast, setForecast] = useState(null)
  const [forecastError, setForecastError] = useState('')
  const [forecastLoading, setForecastLoading] = useState(false)
  const [pastRuns, setPastRuns] = useState([])

  useEffect(() => {
    api.listForecastRuns().then(setPastRuns).catch(() => setPastRuns([]))
  }, [])

  function toggleConcern(concern) {
    setConcerns((c) => (c.includes(concern) ? c.filter((x) => x !== concern) : [...c, concern]))
  }

  async function runForecast() {
    setForecastLoading(true)
    setForecastError('')
    try {
      const run = await api.runForecast({ concerns, volumePct, ratePct, seats, scenario })
      setForecast(run)
      setPastRuns((runs) => [run, ...runs])
    } catch (e) {
      setForecastError(e.message || 'Could not run the forecast.')
    } finally {
      setForecastLoading(false)
    }
  }

  async function openPastRun(runId) {
    try {
      setForecast(await api.getForecastRun(runId))
    } catch {
      setForecastError('Could not open that past run.')
    }
  }

  const input = useMemo(() => ({ volumePct, ratePct, seats, scenario }), [volumePct, ratePct, seats, scenario])
  const local = useMemo(() => localModel(input), [input])
  const result = serverResult || local

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setServerError(false)
    const timer = setTimeout(async () => {
      try {
        const data = await api.simulate(input)
        if (!cancelled && data && typeof data === 'object') setServerResult(data)
      } catch {
        if (!cancelled) { setServerResult(null); setServerError(true) }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 400)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [input])

  const modelled = Number(result.twelveMonthCost ?? result.twelve_month_cost ?? result.modelledCost ?? result.modelled ?? local.twelveMonth)
  const renewalGap = Number(result.renewalGap ?? result.renewal_gap ?? local.renewalGap)
  const termination = Number(result.termination ?? result.terminationPenalty ?? local.termination)
  const unchallenged = Number(result.unchallengedYearly ?? result.unchallenged_yearly ?? local.unchallengedYearly)
  // For Viewer / External roles the server redacts exact amounts. The local
  // model must not leak them back: show the server's ranges instead, and
  // hide the exact-figure explanation text.
  const showAmount = (value, range) => (amountsRedacted ? (range || 'Amount hidden for your role') : formatUSD(value))

  return (
    <div>
      <Seo title="Simulator" description="Model renew, renegotiate, or switch for the Northside Agency contract: 12-month cost, renewal gap, termination cost, and the cost of leaving a flag unchallenged." />
      <nav className="breadcrumbs" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li aria-current="page">Simulator</li></ol></nav>
      <h1 tabIndex={-1}>Simulator: renew, renegotiate, or switch</h1>
      <p className="lead">Start from the contracted annual cost of {amountsRedacted ? 'shown as a range for your role' : formatUSD(BASE)}. Move the sliders to see what the next 12 months could cost under each option.</p>
      {amountsRedacted ? (
        <div className="demo-banner" role="status"><p><strong>Amounts hidden for your role:</strong> costs are shown as ranges, not exact figures.</p></div>
      ) : null}
      {serverError ? <div className="demo-banner" role="status"><p><strong>Demo calculation:</strong> the server could not be reached, so this page is using the local demo calculation with the same figures.</p></div> : null}
      {loading ? <Loading label="Updating model" /> : null}

      <form onSubmit={(e) => e.preventDefault()}>
        <div>
          <label htmlFor="volume">Volume change: {volumePct}%</label>
          <input id="volume" type="range" min="-50" max="100" step="5" value={volumePct} onChange={(e) => setVolumePct(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="rate">Rate change: {ratePct}%</label>
          <input id="rate" type="range" min="0" max="20" step="1" value={ratePct} onChange={(e) => setRatePct(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="seats">Extra seats: {seats}</label>
          <input id="seats" type="range" min="0" max="50" step="1" value={seats} onChange={(e) => setSeats(Number(e.target.value))} />
          <p className="muted">Each extra seat is counted at $1,800 per year. This per-seat figure is a planning assumption, not a contract term.</p>
        </div>
        <fieldset>
          <legend>Scenario</legend>
          <div className="radio-row">
            <label><input type="radio" name="scenario" value="renew" checked={scenario === 'renew'} onChange={() => setScenario('renew')} /> Renew as proposed</label>
            <label><input type="radio" name="scenario" value="renegotiate" checked={scenario === 'renegotiate'} onChange={() => setScenario('renegotiate')} /> Renegotiate</label>
            <label><input type="radio" name="scenario" value="switch" checked={scenario === 'switch'} onChange={() => setScenario('switch')} /> Switch supplier</label>
          </div>
        </fieldset>
      </form>

      <section aria-labelledby="results-heading">
        <h2 id="results-heading">Results for the next 12 months</h2>
        <div className="kpi-grid">
          <article className="kpi-card"><p className="kpi-label">12-month cost ({scenario})</p><p className="kpi-value">{showAmount(modelled, serverResult?.twelveMonthCostRange)}</p><p className="kpi-detail">Modelled cost with volume {volumePct}%, rate {ratePct}%, and {seats} extra seats</p></article>
          <article className="kpi-card"><p className="kpi-label">Renewal proposal</p><p className="kpi-value">{showAmount(RENEWAL, serverResult?.renewalProposalRange)}</p><p className="kpi-detail">Renewal gap vs current contract: {showAmount(renewalGap, serverResult?.renewalGapRange)} more</p></article>
          <article className="kpi-card"><p className="kpi-label">Termination cost</p><p className="kpi-value">{showAmount(termination, serverResult?.terminationPenaltyRange)}</p><p className="kpi-detail">2 months retainer if Bright walks away (Clause 7.2)</p></article>
          <article className="kpi-card"><p className="kpi-label">If FLAG-02 is left unchallenged</p><p className="kpi-value">{amountsRedacted ? (serverResult?.unchallengedAnnualCostRange || 'Amount hidden for your role') : `${formatUSD(unchallenged)} / year`}</p><p className="kpi-detail">{amountsRedacted ? 'The monthly overcharge pattern, times 12 months' : '$1,200 a month overcharge, times 12 months'}</p></article>
        </div>
        <div className="card">
          <h3>What this means</h3>
          {amountsRedacted ? (
            <p>Renewing costs more than the current contract, renegotiating brings it back toward the contracted cost, and switching adds the termination penalty in year 1. Leaving the FLAG-02 rate overcharge unchallenged adds cost on top of any of these options. Exact figures are hidden for your role.</p>
          ) : (
            <>
              {scenario === 'renew' && <p>Renewing at the proposed {formatUSD(RENEWAL)} costs {formatUSD(renewalGap)} more than the current {formatUSD(BASE)} contract. The modelled cost with your sliders is {formatUSD(local.modelled)}.</p>}
              {scenario === 'renegotiate' && <p>Renegotiating to the modelled terms costs {formatUSD(local.modelled)} for 12 months, against {formatUSD(RENEWAL)} to renew as proposed, a difference of {formatUSD(RENEWAL - local.modelled)}.</p>}
              {scenario === 'switch' && <p>Switching costs the modelled {formatUSD(local.modelled)} plus the {formatUSD(termination)} termination penalty, for a first-year total of {formatUSD(local.modelled + termination)}.</p>}
              <p>Leaving the FLAG-02 rate overcharge unchallenged adds {formatUSD(unchallenged)} a year on top of any of these options.</p>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="forecasts-heading" id="forecasts">
        <h2 id="forecasts-heading">Forecasts: what happens next</h2>
        <p className="muted">Four outputs, built from invoice history, the contract rules, team notes, and performance signals. Every figure is plain-code arithmetic from the demo data, with its drivers and confidence shown. The demo has 5 months, 9 invoice lines, and 3 flags, so treat these as planning signals, not predictions.</p>
        <fieldset>
          <legend>Areas of concern (pick up to 3, or none for all five)</legend>
          {[
            ['rate-creep', 'Rate creep'],
            ['duplicate-billing', 'Duplicate billing'],
            ['sla-miss', 'SLA miss'],
            ['renewal-risk', 'Renewal risk'],
            ['scope-creep', 'Scope creep'],
          ].map(([id, label]) => (
            <label key={id} style={{ display: 'block' }}>
              <input type="checkbox" checked={concerns.includes(id)} onChange={() => toggleConcern(id)} disabled={forecastLoading} /> {label}
            </label>
          ))}
        </fieldset>
        <button type="button" className="btn btn-primary" onClick={runForecast} disabled={forecastLoading}>
          {forecastLoading ? 'Running forecast…' : 'Run forecast'}
        </button>
        {forecastError ? <p role="alert">{forecastError}</p> : null}
        {forecast ? (
          <div aria-live="polite">
            <p className="muted">Concerns: {forecast.inputsSnapshot?.concernsLabel || (forecast.concerns?.length ? forecast.concerns.join(', ') : 'All concerns')} · Run {forecast.runId} · {forecast.createdAt ? new Date(forecast.createdAt).toLocaleString() : ''}</p>
            {Object.values(forecast.outputs || {}).map((output) => (
              <article key={output.id} className="card">
                <h3>{output.question}</h3>
                <p><strong>Confidence: {output.confidence}.</strong> {output.confidenceReason}</p>
                <p>{output.explanation}</p>
                {output.id === 'spend-12-month' && output.result ? (
                  <ul>
                    <li>Renew: {formatAmount(output.result.renew, output.result.renewRange)}</li>
                    <li>Renegotiate: {formatAmount(output.result.renegotiate, output.result.renegotiateRange)}</li>
                    <li>Switch, year 1: {formatAmount(output.result.switchYear1, output.result.switchYear1Range)}</li>
                    <li>Renewal gap: {formatAmount(output.result.renewalGap, output.result.renewalGapRange)}</li>
                  </ul>
                ) : null}
                {output.id === 'spend-12-month' && output.cashImpact ? (
                  <p className="muted">Cash impact, Jan to May: {formatAmount(output.cashImpact.billedJanMay, output.cashImpact.billedJanMayRange)} paid against {formatAmount(output.cashImpact.expectedJanMay, output.cashImpact.expectedJanMayRange)} expected, {formatAmount(output.cashImpact.extraCashOut, output.cashImpact.extraCashOutRange)} extra, of which {formatAmount(output.cashImpact.stillAtRisk, output.cashImpact.stillAtRiskRange)} is still at risk and {formatAmount(output.cashImpact.agreedException, output.cashImpact.agreedExceptionRange)} was agreed as included. The {formatAmount(output.cashImpact.rateCreepIfUnchallengedPerYear, output.cashImpact.rateCreepIfUnchallengedPerYearRange)} a year rate-creep figure is a separate line, never added on top of the renewal figure.</p>
                ) : null}
                {output.id === 'at-risk-leakage' && output.result ? (
                  <ul>
                    <li>Recurring leakage: {formatAmount(output.result.recurringPerYear, output.result.recurringPerYearRange)} a year</li>
                    <li>One-off at risk now: {formatAmount(output.result.oneOffAtRisk, output.result.oneOffAtRiskRange)}</li>
                    <li>Open at risk now: {formatAmount(output.result.openAtRiskNow, output.result.openAtRiskNowRange)}</li>
                  </ul>
                ) : null}
                {output.id === 'sla-delivery' && output.result ? (
                  <ul>
                    <li>Forecast SLA: {output.result.forecastSlaPct}% (target {output.result.targetSlaPct}%)</li>
                    <li>On time: {output.result.onTime} of {output.result.total} deliverables</li>
                    <li>Milestones: {output.result.milestonesDone} of {output.result.milestonesTotal}</li>
                    <li>To reach target over the next 50 deliverables, {output.result.onTimeNeededNext50} would need to be on time</li>
                  </ul>
                ) : null}
                {output.id === 'renewal-cost' && output.result ? (
                  <ul>
                    <li>Renew: {formatAmount(output.result.renew, output.result.renewRange)}</li>
                    <li>Renegotiate: {formatAmount(output.result.renegotiate, output.result.renegotiateRange)}</li>
                    <li>Switch, year 1: {formatAmount(output.result.switchYear1, output.result.switchYear1Range)}</li>
                    <li>Notice due by: {output.result.noticeBy}</li>
                  </ul>
                ) : null}
                <h4>Drivers, largest first</h4>
                <ul>
                  {(output.drivers || []).map((d) => (
                    <li key={d.driver}><strong>{d.driver}:</strong> {formatAmount(d.impact, d.impactRange)} — {d.detail}</li>
                  ))}
                </ul>
                <h4>What would change it</h4>
                <ul>{(output.whatWouldChangeIt || []).map((w) => (<li key={w}>{w}</li>))}</ul>
                <details>
                  <summary>Inputs and assumptions</summary>
                  <ul>{(output.assumptions || []).map((a) => (<li key={a}>{a}</li>))}</ul>
                </details>
              </article>
            ))}
          </div>
        ) : null}
        {pastRuns.length ? (
          <div>
            <h3>Past runs</h3>
            <ul>
              {pastRuns.map((run) => (
                <li key={run.runId}>
                  <button type="button" className="btn btn-text" onClick={() => openPastRun(run.runId)}>
                    {run.inputsSnapshot?.concernsLabel || (run.concerns?.length ? run.concerns.join(', ') : 'All concerns')}
                  </button>{' '}
                  <span className="muted">{run.createdAt ? new Date(run.createdAt).toLocaleString() : ''}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  )
}
