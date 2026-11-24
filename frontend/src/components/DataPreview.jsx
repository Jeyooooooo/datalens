/** A scrollable table of the first rows of a dataset. Missing values show as a dash. */
export default function DataPreview({ rows, columns }) {
  if (!rows?.length) return null
  const headers = columns ?? Object.keys(rows[0])

  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-stone-100 text-stone-700">
          <tr>
            {headers.map((header) => (
              <th key={header} className="whitespace-nowrap px-3 py-2 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-stone-100">
              {headers.map((header) => (
                <td key={header} className="max-w-xs truncate whitespace-nowrap px-3 py-1.5 text-stone-700">
                  {isMissing(row[header]) ? <span className="text-stone-400">–</span> : String(row[header])}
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
