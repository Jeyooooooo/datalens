import { formatDate, formatNumber, formatPct } from './format'

/** The type-specific stats to show, as [label, value] pairs. */
export function statRows({ type, stats }) {
  if (type === 'numeric') {
    return [
      ['Mean', formatNumber(stats.mean)],
      ['Median', formatNumber(stats.median)],
      ['Std dev', formatNumber(stats.std)],
      ['Min', formatNumber(stats.min)],
      ['Max', formatNumber(stats.max)],
      ['Skew', formatNumber(stats.skew)],
      ['Outliers', formatNumber(stats.outliers)],
    ]
  }
  if (type === 'categorical' || type === 'boolean') {
    const top = stats.top_values?.[0]
    return top ? [['Most common', `${top.value} (${formatPct(top.pct)})`]] : []
  }
  if (type === 'datetime') {
    return [
      ['From', formatDate(stats.min_date)],
      ['To', formatDate(stats.max_date)],
      ['Range', `${formatNumber(stats.range_days)} days`],
    ]
  }
  return [['Avg length', `${formatNumber(stats.avg_length)} characters`]]
}
