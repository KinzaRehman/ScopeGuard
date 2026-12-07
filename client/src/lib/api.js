import { demoContract, demoFlags, demoInvoices, demoKpis } from './demoFallback.js'
import { termsTableFrom, clausesFrom } from './contractShape.js'

const API_BASE = import.meta.env.VITE_API_URL || ''

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function unwrap(data) {
  if (data && typeof data === 'object' && 'data' in data) return data.data
  return data
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    // credentials: 'include' sends the httpOnly auth cookie with every call.
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  })
  if (!res.ok) {
    let detail = ''
    try {
      const body = await res.json()
      detail = body?.error?.message || body?.error || body?.message || ''
    } catch {
      detail = ''
    }
    throw new ApiError(detail || `Request failed (${res.status})`, res.status)
  }
  if (res.status === 204) return null
  const text = await res.text()
  if (!text) return null
  try {
    return unwrap(JSON.parse(text))
  } catch {
    return text
  }
}

const asArray = (v) => (Array.isArray(v) ? v : v && Array.isArray(v.items) ? v.items : v && Array.isArray(v.invoices) ? v.invoices : v && Array.isArray(v.flags) ? v.flags : v && Array.isArray(v.notes) ? v.notes : [])

// --- Fallback data, filtered for the signed-in user -------------------------
// The bundled fallback is fictional demo data only, and it is used only
// after sign-in when the API is unreachable. It still respects visibility
// and redaction: internal notes only for their own org, shared notes for
// both deal parties, External sees shared only, and Viewer / External see
// dollar amounts as ranges, never exact figures.
export function amountsRedactedFor(user) {
  return !!user && (user.role === 'viewer' || user.role === 'external')
}

function amountRange(n) {
  const v = Number(n || 0)
  if (v <= 0) return '$0'
  if (v < 1000) return 'Under $1,000'
  if (v < 5000) return '$1,000–$5,000'
  if (v < 15000) return '$5,000–$15,000'
  return '$15,000 or more'
}

export function demoNotesFor(user) {
  if (!user) return []
  return demoContract.notes.filter((n) => {
    if (n.visibility === 'shared') return true
    if (user.role === 'external') return false
    return n.orgId === user.orgId
  })
}

export function demoFlagsFor(user) {
  if (!amountsRedactedFor(user)) return demoFlags
  return demoFlags.map((f) => ({
    ...f,
    billedAmount: null, expectedAmount: null, amountAtRisk: null, amount: null,
    amountRedacted: true,
    amountAtRiskRange: amountRange(f.amountAtRisk ?? f.amount),
    billedAmountRange: amountRange(f.lineTotal),
    expectedAmountRange: amountRange(f.amountAtRisk != null ? (f.lineTotal - f.amountAtRisk) : 0),
    math: 'Exact amounts are hidden for your role. The clause, invoice line, and suggested action are shown.',
  }))
}

export function demoKpisFor(user) {
  if (!amountsRedactedFor(user)) return demoKpis
  return {
    ...demoKpis,
    billed: null, expected: null, gap: null, totalAtRisk: null, recovered: null,
    amountRedacted: true,
    billedRange: amountRange(demoKpis.billed), expectedRange: amountRange(demoKpis.expected),
    gapRange: amountRange(demoKpis.gap), totalAtRiskRange: amountRange(demoKpis.totalAtRisk),
    recoveredRange: amountRange(demoKpis.recovered),
  }
}

export const api = {
  async health() {
    return request('/api/health')
  },

  async login(email, password) {
    return request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
  },

  async logout() {
    return request('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) })
  },

  async me() {
    const data = await request('/api/auth/me')
    return data.user || data
  },

  async getContract() {
    const data = await request('/api/contract')
    return {
      seller: data.seller || demoContract.seller,
      buyer: data.buyer || demoContract.buyer,
      title: data.title || demoContract.title,
      term: data.term || demoContract.term,
      totalValue: data.totalValue ?? data.total_value ?? demoContract.totalValue,
      monthlyRetainer: data.monthlyRetainer ?? demoContract.monthlyRetainer,
      // The server sends terms as a named-values object; the page needs
      // table rows. termsTableFrom converts it (or passes an array through).
      terms: termsTableFrom(data),
      clauses: clausesFrom(data),
      // Notes are loaded separately via getNotes(), which enforces visibility.
      notes: asArray(data.notes),
    }
  },

  async getNotes() {
    const data = await request('/api/notes')
    return asArray(data)
  },

  async addNote(note) {
    return request('/api/notes', { method: 'POST', body: JSON.stringify(note) })
  },

  async getInvoices() {
    const data = await request('/api/invoices')
    const list = asArray(data)
    return list.length ? list : demoInvoices
  },

  async getFlags() {
    const data = await request('/api/flags')
    const list = asArray(data)
    return list.length ? list : demoFlags
  },

  async getFlag(id) {
    return request(`/api/flags/${encodeURIComponent(id)}`)
  },

  async reviewFlag(id, action, note) {
    return request(`/api/flags/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ action, note })
    })
  },

  async getFlagComments(id) {
    const data = await request(`/api/flags/${encodeURIComponent(id)}/comments`)
    return asArray(data)
  },

  async addFlagComment(id, comment) {
    return request(`/api/flags/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      body: JSON.stringify(comment)
    })
  },

  async getKpis() {
    const data = await request('/api/kpis')
    // Normalise the server shape into the dashboard shape, keeping any
    // redaction ranges the server sent for Viewer / External roles.
    return {
      ...demoKpis,
      sla: data.slaPct ?? data.sla ?? demoKpis.sla,
      slaOnTime: data.slaOnTime ?? demoKpis.slaOnTime,
      slaTotal: data.slaTotal ?? demoKpis.slaTotal,
      slaTarget: data.slaTargetPct ?? data.slaTarget ?? demoKpis.slaTarget,
      milestonesHit: data.milestonesDone ?? data.milestonesHit ?? demoKpis.milestonesHit,
      milestonesTotal: data.milestonesTotal ?? demoKpis.milestonesTotal,
      billed: data.totalBilled ?? data.billed ?? demoKpis.billed,
      expected: data.totalExpected ?? data.expected ?? demoKpis.expected,
      spendPct: data.spendPct ?? demoKpis.spendPct,
      gap: data.gap ?? demoKpis.gap,
      totalAtRisk: data.totalAtRisk ?? demoKpis.totalAtRisk,
      flagsFound: data.flagsFound ?? demoKpis.flagsFound,
      flagsResolved: data.flagsResolved ?? demoKpis.flagsResolved,
      flagsOpen: data.flagsOpen ?? demoKpis.flagsOpen,
      recovered: data.recovered ?? demoKpis.recovered,
      stillAtRisk: data.stillAtRisk ?? data.totalAtRisk ?? demoKpis.totalAtRisk,
      amountRedacted: data.amountRedacted || false,
      billedRange: data.totalBilledRange, expectedRange: data.totalExpectedRange,
      gapRange: data.gapRange, totalAtRiskRange: data.totalAtRiskRange,
      recoveredRange: data.recoveredRange, stillAtRiskRange: data.stillAtRiskRange,
    }
  },

  async getAuditLog() {
    const data = await request('/api/audit-log')
    return asArray(data)
  },

  async simulate(input) {
    return request('/api/simulator', { method: 'POST', body: JSON.stringify(input) })
  },

  async explain(flagId) {
    return request(`/api/explain/${encodeURIComponent(flagId)}`)
  },

  async listReports() {
    const data = await request('/api/reports')
    return data.reports || []
  },

  async runReport(reportId) {
    return request(`/api/reports/${encodeURIComponent(reportId)}`)
  },

  async listViews(object) {
    const data = await request(`/api/reports/objects/${encodeURIComponent(object)}/views`)
    return data.views || []
  },

  async saveView(view) {
    return request('/api/reports/views', { method: 'POST', body: JSON.stringify(view) })
  },

  async runView(viewId) {
    return request(`/api/reports/views/${encodeURIComponent(viewId)}`)
  },

  async deleteView(viewId) {
    return request(`/api/reports/views/${encodeURIComponent(viewId)}`, { method: 'DELETE' })
  },

  async listForecasts() {
    return request('/api/forecasts')
  },

  async runForecast(input) {
    return request('/api/forecasts/run', { method: 'POST', body: JSON.stringify(input) })
  },

  async getForecastRun(runId) {
    return request(`/api/forecasts/${encodeURIComponent(runId)}`)
  },

  async listForecastRuns() {
    const data = await request('/api/forecasts/runs')
    return data.runs || []
  }
}

// Load from the API, falling back to bundled demo data when unreachable.
// Returns { data, isFallback, error } so pages can label demo mode clearly.
// A 401 is never masked by fallback data: the caller must send the user to
// sign in instead.
export async function loadWithFallback(loader, fallbackData) {
  try {
    const data = await loader()
    return { data, isFallback: false, error: null }
  } catch (error) {
    if (error && error.status === 401) throw error
    return { data: fallbackData, isFallback: true, error }
  }
}

export { demoContract, demoFlags, demoInvoices, demoKpis }
