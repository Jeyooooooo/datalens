/**
 * A scrollable table of dataset rows. Missing values show as a dash.
 * Pass `startRow` to show a row-number column (1-based, like a spreadsheet).
 */
export default function DataPreview({ rows, columns, startRow }) {
  if (!rows?.length) return null
  const headers = columns ?? Object.keys(rows[0])
  const showNumbers = startRow !== undefined

  return (
    <div className="overflow-x-auto card">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-chip text-ink-soft">
          <tr>
            {showNumbers && <th className="px-3 py-2 text-right font-medium text-muted">#</th>}
            {headers.map((header) => (
              <th key={header} className="whitespace-nowrap px-3 py-2 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-line-soft">
              {showNumbers && (
                <td className="px-3 py-1.5 text-right font-mono tabular-nums text-faint">
                  {(startRow + index).toLocaleString('en-US')}
                </td>
              )}
              {headers.map((header) => (
                <td key={header} className="max-w-xs truncate whitespace-nowrap px-3 py-1.5 font-mono text-[13px] text-ink-soft">
                  {isMissing(row[header]) ? <span className="text-faint">–</span> : String(row[header])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function isMissing(value) {
  return value === null || value === undefined || value === ''
}
