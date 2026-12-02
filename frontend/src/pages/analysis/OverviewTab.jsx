import InsightList from '../../components/InsightList'
import StatCard from '../../components/StatCard'
import TypeBadge from '../../components/TypeBadge'
import { formatNumber, formatPct } from '../../utils/format'
import { stagger } from '../../utils/motion'
import PreviewSection from './PreviewSection'

const TOP_INSIGHTS = 6 // enough to sit beside the column list without a big gap
const TYPE_ORDER = ['numeric', 'categorical', 'datetime', 'boolean', 'text']

export default function OverviewTab({ analysis, openTab }) {
  const { overview, columns, insights } = analysis

  return (
    <div className="flex flex-col gap-8">
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Rows" value={formatNumber(overview.rows)} style={stagger(0, 80)} />
        <StatCard label="Columns" value={formatNumber(overview.columns)} style={stagger(1, 80)} />
        <StatCard
          style={stagger(2, 80)}
          label="Missing cells"
          value={formatNumber(overview.missing_cells)}
          note={`${formatPct(overview.missing_pct)} of all cells`}
        />
        <StatCard
          style={stagger(3, 80)}
          label="Duplicate rows"
          value={formatNumber(overview.duplicate_rows)}
          note={overview.duplicate_rows ? 'Exact copies of another row' : 'No exact duplicates'}
        />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 font-semibold text-ink">Column types</h2>
          <div className="mb-3 flex flex-wrap gap-2 text-sm text-ink-soft">
            {TYPE_ORDER.filter((type) => overview.column_types[type] > 0).map((type) => (
              <span key={type} className="card px-3 py-1">
                <span className="font-semibold">{overview.column_types[type]}</span> {type}
              </span>
            ))}
          </div>
          <ul className="divide-y divide-line-soft card">
            {columns.map((column, index) => (
              <li
                key={column.name}
                style={stagger(index, 35, 15)}
                className="flex animate-fade-in items-center justify-between gap-3 px-4 py-2 text-sm transition-colors hover:bg-canvas/70"
              >
                <span className="min-w-0 wrap-anywhere font-medium text-ink-soft">{column.name}</span>
                <span className="flex shrink-0 items-center gap-3">
                  {column.missing > 0 && (
                    <span className="text-xs text-muted">{formatPct(column.missing_pct)} missing</span>
                  )}
                  <TypeBadge type={column.type} />
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-semibold text-ink">Top insights</h2>
            {insights.length > TOP_INSIGHTS && (
              <button type="button" onClick={() => openTab('insights')} className="py-1 text-sm font-medium text-accent-dark hover:underline">
                See all {insights.length}
              </button>
            )}
          </div>
          <InsightList insights={insights.slice(0, TOP_INSIGHTS)} grouped={false} />
        </div>
      </section>

      <PreviewSection analysis={analysis} />
    </div>
  )
}
