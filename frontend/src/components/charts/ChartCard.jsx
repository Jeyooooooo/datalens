import { formatNumber } from '../../utils/format'

/**
 * A titled frame around a chart, with an optional "View data table" toggle so
 * the numbers are readable without the chart (accessibility, copying values).
 */
export default function ChartCard({ title, subtitle, table, children }) {
  return (
    <figure className="rounded-xl border border-stone-200 bg-white p-4">
      <figcaption className="mb-3">
        <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
        {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
      </figcaption>
      {children}
      {table && <DataTable {...table} />}
    </figure>
  )
}

function DataTable({ rows, xKey, yKey, xLabel, yLabel, formatX = String }) {
  return (
    <details className="mt-2 text-xs text-stone-600">
      <summary className="cursor-pointer select-none hover:text-stone-900">
        View data table
      </summary>
      <div className="mt-2 max-h-60 overflow-auto rounded border border-stone-200">
        <table className="w-full text-left">
          <thead className="sticky top-0 bg-stone-100">
            <tr>
              <th className="px-2 py-1 font-medium">{xLabel}</th>
              <th className="px-2 py-1 text-right font-medium">{yLabel}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-t border-stone-100">
                <td className="px-2 py-1">{formatX(row[xKey])}</td>
                <td className="px-2 py-1 text-right tabular-nums">{formatNumber(row[yKey])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
