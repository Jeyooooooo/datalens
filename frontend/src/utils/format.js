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

/** A value from a dataset row, for display: "2024-03-09T00:00:00" -> "2024-03-09". */
export function formatCell(value) {
  if (typeof value === 'string') return value.replace(/^(\d{4}-\d{2}-\d{2})T00:00:00$/, '$1')
  return formatNumber(value)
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

/**
 * Short date for chart axes, where space is tight: "May 15" for days and weeks,
 * "Jan '24" for the first of a month (monthly data), so years stay visible.
 */
export function formatDateShort(isoDate) {
  const date = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return String(isoDate)
  const month = date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
  if (date.getUTCDate() === 1) return `${month} '${String(date.getUTCFullYear()).slice(2)}`
  return `${month} ${date.getUTCDate()}`
}

/** "2024-05-01" -> "May 1, 2024". Dates are read as UTC so they don't shift a day. */
export function formatDate(isoDate) {
  const date = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? String(isoDate) : shortDate.format(date)
}
