import InsightList from '../../components/InsightList'
import { baseName, downloadFile, insightsToCsv } from '../../utils/exportReport'

export default function InsightsTab({ analysis }) {
  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="text-sm text-stone-500">
          Findings are generated automatically by simple rules. Correlations show that values
          move together, not that one causes the other.
        </p>
        {analysis.insights.length > 0 && (
          <button
            type="button"
            onClick={() =>
              downloadFile(`${baseName(analysis.filename)}_insights.csv`, insightsToCsv(analysis.insights), 'text/csv')
            }
            className="shrink-0 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            Download CSV
          </button>
        )}
      </div>
      <InsightList insights={analysis.insights} />
    </div>
  )
}
