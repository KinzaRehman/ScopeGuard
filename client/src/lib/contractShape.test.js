// Regression tests for the /contract blank-page bug (Nov 30, 2026).
//
// The server sends contract terms as a named-values object and clauses as
// { id, title, quote }. The Contract page used to call .map() on the terms
// object, which threw during render and React unmounted the whole app to a
// blank page. termsTableFrom / clausesFrom normalise the server shape into
// the rows the page renders. These tests import the REAL server payload from
// server/src/services/demoData.js, so they fail if either side of that
// server -> client shape contract drifts.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { termsTableFrom, clausesFrom } from './contractShape.js'
import { contract as serverContract } from '../../../server/src/services/demoData.js'
import { demoContract } from './demoFallback.js'

describe('termsTableFrom', () => {
  it('turns the real server terms object into 12 table rows', () => {
    const rows = termsTableFrom(serverContract)
    assert.equal(rows.length, 12)
    assert.deepEqual(
      rows.map((r) => r.term),
      [
        'Monthly retainer',
        'Campaign setup',
        'Extra work rate',
        'Rate cap',
        'Premium support',
        'Extra reporting',
        'Banned fees',
        'Milestone rule',
        'SLA target',
        'Renewal',
        'Termination penalty',
        'Renewal proposal on file',
      ]
    )
  })

  it('fills each row with the real demo figures', () => {
    const rows = termsTableFrom(serverContract)
    const byTerm = Object.fromEntries(rows.map((r) => [r.term, r]))
    assert.equal(byTerm['Monthly retainer'].value, '$15,000, payable monthly')
    assert.equal(byTerm['Monthly retainer'].clause, '2.1')
    assert.equal(byTerm['Campaign setup'].value, '$11,200, one-time only, charged once at kick-off')
    assert.equal(byTerm['Extra work rate'].value, '$150/hour, for work beyond the retainer')
    assert.match(byTerm['Rate cap'].value, /3% per year/)
    assert.equal(byTerm['SLA target'].value, '95% of deliverables on time')
    assert.match(byTerm['Termination penalty'].value, /\$30,000/)
    assert.match(byTerm['Renewal proposal on file'].value, /\$218,000/)
  })

  it('regression: the raw server terms object has no .map (the blank-page bug)', () => {
    assert.equal(typeof serverContract.terms, 'object')
    assert.equal(Array.isArray(serverContract.terms), false)
    assert.throws(() => serverContract.terms.map((t) => t), TypeError)
  })

  it('passes an array of rows through unchanged', () => {
    const rows = termsTableFrom(demoContract)
    assert.equal(rows, demoContract.terms)
    assert.equal(rows.length, 12)
  })

  it('fills in defaults for missing values instead of crashing', () => {
    const rows = termsTableFrom({ terms: { extraHourRate: 200 } })
    assert.equal(rows.length, 12)
    const byTerm = Object.fromEntries(rows.map((r) => [r.term, r]))
    assert.equal(byTerm['Monthly retainer'].value, '—, payable monthly')
    assert.equal(byTerm['Extra work rate'].value, '$200/hour, for work beyond the retainer')
    assert.match(byTerm['Rate cap'].value, /3% per year/)
    assert.equal(byTerm['SLA target'].value, '95% of deliverables on time')
  })

  it('falls back to the demo table when terms are missing', () => {
    assert.equal(termsTableFrom({}), demoContract.terms)
    assert.equal(termsTableFrom(null), demoContract.terms)
    assert.equal(termsTableFrom(undefined), demoContract.terms)
  })
})

describe('clausesFrom', () => {
  it('turns the real server clauses into 11 page clauses', () => {
    const clauses = clausesFrom(serverContract)
    assert.equal(clauses.length, 11)
    assert.deepEqual(clauses[0], {
      clause: '2.1',
      title: 'Retainer',
      text: 'Bright Retail will pay Northside Agency $15,000 per month for the marketing services in the SOW, for 12 months from 1 January 2026.',
    })
    assert.equal(clauses[9].clause, '7.1')
    assert.equal(clauses[9].title, 'Renewal')
    assert.equal(clauses[10].clause, '7.2')
    assert.equal(clauses[10].title, 'Termination')
  })

  it('passes already-normalised clauses through unchanged', () => {
    const clauses = clausesFrom(demoContract)
    assert.equal(clauses.length, 10)
    assert.equal(clauses[0].clause, '2.1')
    assert.equal(clauses[0].text, demoContract.clauses[0].text)
  })

  it('falls back to the demo clauses when none are sent', () => {
    assert.equal(clausesFrom({}).length, 10)
    assert.equal(clausesFrom(null).length, 10)
  })
})
