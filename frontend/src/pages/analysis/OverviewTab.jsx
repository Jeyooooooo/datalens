import DataPreview from '../../components/DataPreview'
import InsightList from '../../components/InsightList'
import StatCard from '../../components/StatCard'
import TypeBadge from '../../components/TypeBadge'
import { formatNumber, formatPct } from '../../utils/format'

const TYPE_ORDER = ['numeric', 'categorical', 'datetime', 'boolean', 'text']

export default function OverviewTab({ analysis, openTab }) {
  const { overview, columns, insights, preview } = analysis

  return (
    <div className="flex flex-col gap-8">
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Rows" value={formatNumber(overview.rows)} />
        <StatCard label="Columns" value={formatNumber(overview.columns)} />
        <StatCard
          label="Missing cells"
          value={formatNumber(overview.missing_cells)}
          note={`${formatPct(overview.missing_pct)} of all cells`}
        />
        <StatCard
          label="Duplicate rows"
          value={formatNumber(overview.duplicate_rows)}
          note={overview.duplicate_rows ? 'Exact copies of another row' : 'No exact duplicates'}
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 font-semibold text-stone-900">Column types</h2>
          <div className="mb-3 flex flex-wrap gap-2 text-sm text-stone-700">
            {TYPE_ORDER.filter((type) => overview.column_types[type] > 0).map((type) => (
              <span key={type} className="rounded-lg border border-stone-200 bg-white px-3 py-1">
                <span className="font-semibold">{overview.column_types[type]}</span> {type}
              </span>
            ))}
          </div>
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
            {columns.map((column) => (
              <li key={column.name} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                <span className="truncate font-medium text-stone-800">{column.name}</span>
                <span className="flex shrink-0 items-center gap-3">
                  {column.missing > 0 && (
                    <span className="text-xs text-stone-500">{formatPct(column.missing_pct)} missing</span>
                  )}
                  <TypeBadge type={column.type} />
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-semibold text-stone-900">Top insights</h2>
            {insights.length > 3 && (
              <button type="button" onClick={() => openTab('insights')} className="text-sm font-medium text-accent hover:underline">
                See all {insights.length}
              </button>
            )}
          </div>
          <InsightList insights={insights.slice(0, 3)} grouped={false} />
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-stone-900">First {preview.length} rows</h2>
        <DataPreview rows={preview} columns={columns.map((column) => column.name)} />
      </section>
    </div>
  )
}
