export function formatUSD(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '$0'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(n)
}

export function formatUSDExact(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '$0'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(n)
}

export function formatPct(value, decimals = 0) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '0%'
  return `${n.toFixed(decimals)}%`
}

// Amount display that respects redaction: when the server redacts a dollar
// amount it sends null plus a range (for example "$1,000–$5,000"). Never
// render null as $0, which would be a wrong figure.
export function formatAmount(value, range) {
  if (value === null || value === undefined || value === '') {
    return range || 'Amount hidden for your role'
  }
  return formatUSD(value)
}

// Same range buckets the server uses, for client-side totals.
export function amountRange(n) {
  const v = Number(n || 0)
  if (v <= 0) return '$0'
  if (v < 1000) return 'Under $1,000'
  if (v < 5000) return '$1,000–$5,000'
  if (v < 15000) return '$5,000–$15,000'
  return '$15,000 or more'
}
