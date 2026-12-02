import { useState } from 'react'
import { explore } from '../../api/client'
import BarChartView from '../../components/charts/BarChartView'
import BoxPlotView from '../../components/charts/BoxPlotView'
import ChartCard from '../../components/charts/ChartCard'
import HeatmapView from '../../components/charts/HeatmapView'
import LineChartView from '../../components/charts/LineChartView'
import ScatterChartView from '../../components/charts/ScatterChartView'
import ApiError from '../../components/ApiError'
import Dropdown from '../../components/Dropdown'
import Loader from '../../components/Loader'
import { formatDate, formatDateShort, formatNumber } from '../../utils/format'

const AGGREGATIONS = [
  { value: 'mean', label: 'Average' },
  { value: 'sum', label: 'Sum' },
  { value: 'median', label: 'Median', hint: 'middle value' },
  { value: 'count', label: 'Count', hint: 'rows' },
]

/**
 * Each chart type and what it needs:
 *   x:   which column types work on the X axis (null = any)
 *   y:   'optional-numeric' (aggregate it, or count rows), 'numeric', 'category' or 'none'
 *   agg: whether the Aggregation choice applies
 */
const CHART_TYPES = [
  { value: 'bar', label: 'Bar', hint: 'compare groups', x: null, y: 'optional-numeric', agg: true },
  { value: 'line', label: 'Line', hint: 'change over X', x: null, y: 'optional-numeric', agg: true },
  { value: 'area', label: 'Area', hint: 'volume over X', x: null, y: 'optional-numeric', agg: true },
  { value: 'scatter', label: 'Scatter', hint: 'relationship', x: ['numeric'], y: 'numeric', agg: false },
  { value: 'histogram', label: 'Histogram', hint: 'distribution', x: ['numeric'], y: 'none', agg: false },
  { value: 'box', label: 'Box plot', hint: 'spread by group', x: ['categorical', 'boolean'], y: 'numeric', agg: false },
  { value: 'heatmap', label: 'Heatmap', hint: 'two categories', x: ['categorical', 'boolean'], y: 'category', agg: false },
]
const chartInfo = (chart) => CHART_TYPES.find((c) => c.value === chart)
const isCategory = (type) => type === 'categorical' || type === 'boolean'

/** The Y-axis choices that make sense for a chart type. */
function yOptionsFor(chart, columns) {
  const kind = chartInfo(chart).y
  const numeric = columns.filter((c) => c.type === 'numeric').map((c) => ({ value: c.name, label: c.name }))
  if (kind === 'none') return [{ value: '', label: 'Not used', hint: 'counts rows' }]
  if (kind === 'category') {
    return columns.filter((c) => isCategory(c.type)).map((c) => ({ value: c.name, label: c.name, hint: c.type }))
  }
  if (kind === 'numeric') return numeric
  return [{ value: '', label: 'None', hint: 'count rows' }, ...numeric]
}

/**
 * Adjust X and Y so they suit the chosen chart type, when the current choice
 * doesn't (e.g. switching to Histogram picks a numeric X).
 */
function fitToChart(settings, columns) {
  const info = chartInfo(settings.chart)
  const typeOf = Object.fromEntries(columns.map((c) => [c.name, c.type]))
  let { x, y } = settings
  if (info.x && !info.x.includes(typeOf[x])) {
    x = columns.find((c) => info.x.includes(c.type))?.name ?? x
  }
  const yChoices = yOptionsFor(settings.chart, columns).map((o) => o.value)
  // Charts that compare two columns (scatter, box, heatmap) shouldn't use the same one twice.
  const sameColumnTwice = (info.y === 'numeric' || info.y === 'category') && y === x
  if (!yChoices.includes(y) || sameColumnTwice) {
    y = yChoices.find((value) => value !== x) ?? yChoices[0] ?? ''
  }
  return { ...settings, x, y }
}

/** Sensible starting choices: a category on X and a number on Y, if there are any. */
function defaultSettings(columns) {
  const x = columns.find((c) => c.type === 'categorical') ?? columns[0]
  const y = columns.find((c) => c.type === 'numeric' && c.name !== x.name)
  return { x: x.name, y: y?.name ?? '', agg: y ? 'mean' : 'count', chart: 'bar' }
}

/** Explain why the current choices can't be charted, or return null if they can. */
function problemWith(settings, typeOf) {
  const info = chartInfo(settings.chart)
  const name = info.label.toLowerCase()
  if (info.x && !info.x.includes(typeOf[settings.x])) {
    const needed = info.x.includes('numeric') ? 'numeric' : 'categorical'
    return `A ${name} needs a ${needed} X column, and this dataset has none.`
  }
  if (info.y === 'numeric' && !settings.y) return `A ${name} needs a numeric Y column.`
  if (info.y === 'category') {
    if (!settings.y) return 'A heatmap needs a second categorical column.'
    if (settings.y === settings.x) return 'Choose two different columns for a heatmap.'
  }
  if (info.agg && settings.agg !== 'count' && !settings.y) return 'Choose a Y column, or use "Count".'
  return null
}

function yAxisLabel({ agg, y, chart }) {
  if (chart === 'scatter' || chart === 'box' || chart === 'heatmap') return y
  if (chart === 'histogram') return 'Rows'
  if (agg === 'count') return y ? `Count of ${y}` : 'Rows'
  const label = AGGREGATIONS.find((a) => a.value === agg).label
  return `${label} ${y}`
}

export default function ExploreTab({ analysis }) {
  const { columns } = analysis
  const typeOf = Object.fromEntries(columns.map((c) => [c.name, c.type]))

  const [settings, setSettings] = useState(() => defaultSettings(columns))
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const info = chartInfo(settings.chart)
  const problem = problemWith(settings, typeOf)
  const usesAgg = info.agg && Boolean(settings.y)
  const update = (field) => (value) => setSettings(fitToChart({ ...settings, [field]: value }, columns))
  const xOptions = columns.map((c) => ({ value: c.name, label: c.name, hint: c.type }))

  async function buildChart(event) {
    event.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const response = await explore({
        dataset_id: analysis.dataset_id,
        x: settings.x,
        y: settings.y || null,
        agg: usesAgg ? settings.agg : 'count',
        chart: settings.chart,
        limit: 20,
      })
      setResult({ ...response, settings })
    } catch (err) {
      setError(err)
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={buildChart} className="card grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <Dropdown label="Chart type" value={settings.chart} options={CHART_TYPES} onChange={update('chart')} />
        <Dropdown label="X axis" value={settings.x} options={xOptions} onChange={update('x')} />
        <Dropdown
          label="Y axis"
          value={settings.y}
          options={yOptionsFor(settings.chart, columns)}
          onChange={update('y')}
          disabled={info.y === 'none'}
        />
        <Dropdown
          label="Aggregation"
          value={usesAgg ? settings.agg : 'count'}
          options={AGGREGATIONS}
          onChange={update('agg')}
          disabled={!usesAgg}
        />
        <button
          type="submit"
          disabled={Boolean(problem) || loading}
          className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white shadow-card transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          Build chart
        </button>
        {problem && <p className="text-sm text-muted sm:col-span-2 lg:col-span-5">{problem}</p>}
      </form>

      {loading && <Loader message="Building chart…" />}
      <ApiError error={error} />
      {!loading && result && <ExploreChart result={result} typeOf={typeOf} />}
      {!loading && !result && !error && (
        <p className="text-sm text-muted">Pick a chart type and columns, then press “Build chart”.</p>
      )}
    </div>
  )
}

function ExploreChart({ result, typeOf }) {
  const { settings, data, chart } = result
  if (data.length === 0) {
    return <p className="text-sm text-muted">No data to show for these choices.</p>
  }

  const { x, y } = settings
  const xIsDate = typeOf[x] === 'datetime'
  const formatX = xIsDate ? formatDate : (value) => (typeof value === 'number' ? formatNumber(value) : String(value))
  const formatXTick = xIsDate ? formatDateShort : formatX
  const yLabel = yAxisLabel(settings)
  // Bar, line and area charts get {label, value} points: Recharts copies each
  // point's fields onto the drawn shape, so fields named "x"/"y" would clash.
  const points = data.map((point) => ({ label: point.x, value: point.y }))
  const pointsTable = { rows: points, xKey: 'label', yKey: 'value', xLabel: x, yLabel, formatX }

  if (chart === 'histogram') {
    return (
      <ChartCard
        title={`Distribution of ${x}`}
        subtitle={`Rows in ${data.length} equal-width ranges of ${x}`}
        table={{ ...pointsTable, xLabel: `${x} range`, yLabel: 'Rows' }}
      >
        <BarChartView data={points} xLabel={x} yLabel="Rows" height={320} />
      </ChartCard>
    )
  }

  if (chart === 'box') {
    return (
      <ChartCard
        title={`Spread of ${y} by ${x}`}
        subtitle="Box: middle 50% of values · dark line: median · whiskers: typical range (1.5 × IQR). Highest median first."
        table={{
          rows: data,
          columns: [
            { key: 'x', label: x },
            { key: 'min', label: 'Low', numeric: true },
            { key: 'q1', label: 'Q1', numeric: true },
            { key: 'median', label: 'Median', numeric: true },
            { key: 'q3', label: 'Q3', numeric: true },
            { key: 'max', label: 'High', numeric: true },
            { key: 'count', label: 'Rows', numeric: true },
          ],
        }}
      >
        <BoxPlotView data={data} xLabel={x} yLabel={y} />
      </ChartCard>
    )
  }

  if (chart === 'heatmap') {
    return (
      <ChartCard
        title={`Rows by ${x} and ${y}`}
        subtitle="Darker cells hold more rows. Shows the most common categories of each column."
        table={{
          rows: data,
          columns: [
            { key: 'x', label: x },
            { key: 'y', label: y },
            { key: 'value', label: 'Rows', numeric: true },
          ],
        }}
      >
        <HeatmapView cells={data} xLabel={x} yLabel={y} />
      </ChartCard>
    )
  }

  if (chart === 'scatter') {
    return (
      <ChartCard
        title={`${y} vs ${x}`}
        subtitle={data.length >= 1000 ? 'Showing a random sample of 1,000 points' : null}
        table={{ rows: data, xKey: 'x', yKey: 'y', xLabel: x, yLabel: y, formatX: formatNumber }}
      >
        <ScatterChartView data={data} xLabel={x} yLabel={y} />
      </ChartCard>
    )
  }

  // bar, line, area
  const subtitle = chart === 'bar' && !xIsDate ? `Top ${data.length} groups, highest first` : null
  return (
    <ChartCard title={`${yLabel} by ${x}`} subtitle={subtitle} table={pointsTable}>
      {chart === 'bar' ? (
        <BarChartView
          data={points}
          xLabel={x}
          yLabel={yLabel}
          formatX={formatX}
          formatXTick={formatXTick}
          orientation={xIsDate ? 'vertical' : 'horizontal'}
          height={xIsDate ? 320 : undefined}
        />
      ) : (
        <LineChartView
          data={points}
          xLabel={x}
          yLabel={yLabel}
          formatX={formatX}
          formatXTick={formatXTick}
          height={320}
          variant={chart}
        />
      )}
    </ChartCard>
  )
}
