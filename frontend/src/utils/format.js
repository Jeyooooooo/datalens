// Number and date formatting shared across the app.

const fullNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const compactNumber = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

/** 1234.567 -> "1,234.57". Non-numbers are returned as text; null -> "–". */
export function formatNumber(value) {
  if (value === null || value === undefined) return '–'
  if (typeof value !== 'number') return String(value)
  return fullNumber.format(value)
}

/** For axis ticks: full under 10,000, compact above (12K, 1.5M). */
export function formatTick(value) {
  if (typeof value !== 'number') return String(value)
  return Math.abs(value) >= 10000 ? compactNumber.format(value) : fullNumber.format(value)
}

/** True if every value of `key` in the data is a whole number (e.g. counts). */
export function allIntegers(data, key) {
  return data.every((row) => Number.isInteger(row[key]))
}

/** 12.345 -> "12.35%". */
export function formatPct(value) {
  return `${formatNumber(value)}%`
}

/** "2024-05-01" -> "May 1, 2024". Dates are read as UTC so they don't shift a day. */
export function formatDate(isoDate) {
  const date = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? String(isoDate) : shortDate.format(date)
}
