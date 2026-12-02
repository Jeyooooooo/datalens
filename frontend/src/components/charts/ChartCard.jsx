import { formatNumber } from '../../utils/format'

/**
 * A titled frame around a chart, with an optional "View data table" toggle so
 * the numbers are readable without the chart (accessibility, copying values).
 *
 * table: either { rows, xKey, yKey, xLabel, yLabel, formatX } for a two-column
 * table, or { rows, columns: [{ key, label, numeric? , format? }] } for more columns.
 */
export default function ChartCard({ title, subtitle, table, children }) {
  return (
    <figure className="card p-3 sm:p-4">
      <figcaption className="mb-3">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
      </figcaption>
      {children}
      {table && <DataTable {...table} />}
    </figure>
  )
}

function DataTable({ rows, columns, xKey, yKey, xLabel, yLabel, formatX = String }) {
  const cols = columns ?? [
    { key: xKey, label: xLabel, format: formatX },
    { key: yKey, label: yLabel, numeric: true },
  ]
  return (
    <details className="mt-1 text-xs text-muted">
      <summary className="cursor-pointer py-1.5 select-none hover:text-ink">
        View data table
      </summary>
      <div className="mt-2 max-h-60 overflow-auto rounded border border-line">
        <table className="w-full text-left">
          <thead className="sticky top-0 bg-chip">
            <tr>
              {cols.map((col) => (
                <th key={col.key} className={`px-2 py-1 font-medium ${col.numeric ? 'text-right' : ''}`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-t border-line-soft">
                {cols.map((col) => (
                  <td
                    key={col.key}
                    className={`px-2 py-1 ${col.numeric ? 'text-right font-mono tabular-nums' : ''}`}
                  >
                    {col.numeric ? formatNumber(row[col.key]) : (col.format ?? String)(row[col.key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
