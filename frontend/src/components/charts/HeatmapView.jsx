import { formatNumber } from '../../utils/format'

/**
 * A heatmap of row counts for two categorical columns.
 * cells: [{ x, y, value }], already ordered with the most common categories first.
 *
 * Colors follow a single-hue sequential scale (light = few rows, dark teal = many),
 * and every cell is labeled with its count, so color is never the only cue.
 */
export default function HeatmapView({ cells, xLabel, yLabel }) {
  const xCategories = [...new Set(cells.map((cell) => cell.x))]
  const yCategories = [...new Set(cells.map((cell) => cell.y))]
  const lookup = new Map(cells.map((cell) => [`${cell.x}\u0000${cell.y}`, cell.value]))
  const highest = Math.max(1, ...cells.map((cell) => cell.value))

  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <table className="border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th className="px-2 text-left align-bottom font-medium text-muted">
                {yLabel} ↓ / {xLabel} →
              </th>
              {xCategories.map((category) => (
                <th key={category} className="max-w-24 truncate px-1 pb-1 text-center font-medium text-ink-soft" title={String(category)}>
                  {String(category)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {yCategories.map((row) => (
              <tr key={row}>
                <th className="max-w-36 truncate px-2 text-left font-medium text-ink-soft" title={String(row)}>
                  {String(row)}
                </th>
                {xCategories.map((column) => {
                  const value = lookup.get(`${column}\u0000${row}`) ?? 0
                  return <HeatCell key={column} value={value} share={value / highest} label={`${row} × ${column}`} />
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Legend highest={highest} />
    </div>
  )
}

function HeatCell({ value, share, label }) {
  // Mix the accent into the paper color: 6% for the smallest count up to 100% for the largest.
  const strength = value === 0 ? 0 : Math.round(6 + share * 94)
  const background = value === 0 ? 'var(--color-chip)' : `color-mix(in srgb, var(--color-accent) ${strength}%, var(--color-surface))`
  const darkCell = strength > 55
  return (
    <td
      className={`h-10 min-w-14 rounded px-2 text-center font-mono font-medium ${darkCell ? 'text-white' : 'text-ink-soft'}`}
      style={{ background }}
      title={`${label}: ${formatNumber(value)} rows`}
    >
      {formatNumber(value)}
    </td>
  )
}

function Legend({ highest }) {
  return (
    <div className="mt-2 flex items-center gap-2 text-xs text-muted" aria-hidden="true">
      <span>Fewer rows</span>
      <span
        className="h-2 w-32 rounded-full"
        style={{ background: 'linear-gradient(to right, color-mix(in srgb, var(--color-accent) 6%, var(--color-surface)), var(--color-accent))' }}
      />
      <span>More rows (up to {formatNumber(highest)})</span>
    </div>
  )
}
