import { formatDate, formatDateShort, formatNumber, formatPct } from '../utils/format'
import BarChartView from './charts/BarChartView'
import ChartCard from './charts/ChartCard'
import LineChartView from './charts/LineChartView'
import TypeBadge from './TypeBadge'

/** One column's profile: type, missing/unique counts, stats and its chart. */
export default function ColumnCard({ column, style }) {
  return (
    <article className="card card-hover flex animate-fade-up flex-col gap-3 p-4" style={style}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="break-all font-semibold text-ink">{column.name}</h3>
        <TypeBadge type={column.type} />
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
        <Stat label="Missing" value={`${formatNumber(column.missing)} (${formatPct(column.missing_pct)})`} />
        <Stat label="Unique" value={formatNumber(column.unique)} />
        {statRows(column).map(([label, value]) => (
          <Stat key={label} label={label} value={value} />
        ))}
      </dl>

      <ColumnChart column={column} />
    </article>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-medium font-mono tabular-nums text-ink-soft">{value}</dd>
    </div>
  )
}

/** The type-specific stats to show, as [label, value] pairs. */
function statRows({ type, stats }) {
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

function ColumnChart({ column }) {
  const { chart, name } = column
  if (!chart || chart.data.length === 0) return null

  if (chart.kind === 'histogram') {
    return (
      <ChartCard
        title={`Distribution of ${name}`}
        table={{ rows: chart.data, xKey: 'label', yKey: 'value', xLabel: name, yLabel: 'Rows' }}
      >
        <BarChartView data={chart.data} xLabel={name} yLabel="Rows" height={220} />
      </ChartCard>
    )
  }
  if (chart.kind === 'bar') {
    return (
      <ChartCard
        title={`Most common values in ${name}`}
        subtitle={column.unique > 10 ? `Top 10 of ${formatNumber(column.unique)} values` : null}
        table={{ rows: chart.data, xKey: 'label', yKey: 'value', xLabel: name, yLabel: 'Rows' }}
      >
        <BarChartView data={chart.data} xLabel={name} yLabel="Rows" orientation="horizontal" />
      </ChartCard>
    )
  }
  return (
    <ChartCard
      title={`Rows over time (${name})`}
      table={{ rows: chart.data, xKey: 'label', yKey: 'value', xLabel: 'Period starting', yLabel: 'Rows', formatX: formatDate }}
    >
      <LineChartView data={chart.data} xLabel={name} yLabel="Rows" formatX={formatDate} formatXTick={formatDateShort} height={220} />
    </ChartCard>
  )
}
