import { useState } from 'react'
import { explore } from '../../api/client'
import BarChartView from '../../components/charts/BarChartView'
import ChartCard from '../../components/charts/ChartCard'
import LineChartView from '../../components/charts/LineChartView'
import ScatterChartView from '../../components/charts/ScatterChartView'
import ApiError from '../../components/ApiError'
import Loader from '../../components/Loader'
import { formatDate, formatDateShort, formatNumber } from '../../utils/format'

const AGGREGATIONS = [
  { value: 'mean', label: 'Average' },
  { value: 'sum', label: 'Sum' },
  { value: 'median', label: 'Median' },
  { value: 'count', label: 'Count' },
]
const CHART_TYPES = [
  { value: 'bar', label: 'Bar' },
  { value: 'line', label: 'Line' },
  { value: 'scatter', label: 'Scatter' },
]

/** Sensible starting choices: a category on X and a number on Y, if there are any. */
function defaultSettings(columns) {
  const x = columns.find((c) => c.type === 'categorical') ?? columns[0]
  const y = columns.find((c) => c.type === 'numeric' && c.name !== x.name)
  return { x: x.name, y: y?.name ?? '', agg: y ? 'mean' : 'count', chart: 'bar' }
}

/** Explain why the current choices can't be charted, or return null if they can. */
function problemWith(settings, typeOf) {
  if (settings.chart === 'scatter') {
    if (!settings.y) return 'A scatter chart needs a Y column.'
    if (typeOf[settings.x] !== 'numeric' || typeOf[settings.y] !== 'numeric') {
      return 'A scatter chart needs numeric columns for both X and Y.'
    }
  } else if (settings.agg !== 'count' && !settings.y) {
    return 'Choose a Y column, or use "Count".'
  }
  return null
}

function yAxisLabel({ agg, y, chart }) {
  if (chart === 'scatter') return y
  if (agg === 'count') return y ? `Count of ${y}` : 'Rows'
  const label = AGGREGATIONS.find((a) => a.value === agg).label
  return `${label} ${y}`
}

export default function ExploreTab({ analysis }) {
  const { columns } = analysis
  const typeOf = Object.fromEntries(columns.map((c) => [c.name, c.type]))
  const numericColumns = columns.filter((c) => c.type === 'numeric')

  const [settings, setSettings] = useState(() => defaultSettings(columns))
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const problem = problemWith(settings, typeOf)
  const update = (field) => (event) => setSettings({ ...settings, [field]: event.target.value })

  async function buildChart(event) {
    event.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const response = await explore({
        dataset_id: analysis.dataset_id,
        x: settings.x,
        y: settings.y || null,
        agg: settings.y ? settings.agg : 'count',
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
      <form onSubmit={buildChart} className="grid gap-4 card p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <Select label="X axis" value={settings.x} onChange={update('x')}>
          {columns.map((c) => (
            <option key={c.name} value={c.name}>{c.name} ({c.type})</option>
          ))}
        </Select>
        <Select label="Y axis" value={settings.y} onChange={update('y')}>
          <option value="">None (count rows)</option>
          {numericColumns.map((c) => (
            <option key={c.name} value={c.name}>{c.name}</option>
          ))}
        </Select>
        <Select
          label="Aggregation"
          value={settings.y ? settings.agg : 'count'}
          onChange={update('agg')}
          disabled={!settings.y || settings.chart === 'scatter'}
        >
          {AGGREGATIONS.map((a) => (
            <option key={a.value} value={a.value}>{a.label}</option>
          ))}
        </Select>
        <Select label="Chart type" value={settings.chart} onChange={update('chart')}>
          {CHART_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </Select>
        <button
          type="submit"
          disabled={Boolean(problem) || loading}
          className="rounded-lg bg-ink px-4 py-2 font-medium text-white hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          Build chart
        </button>
        {problem && <p className="text-sm text-muted sm:col-span-2 lg:col-span-5">{problem}</p>}
      </form>

      {loading && <Loader message="Building chart…" />}
      <ApiError error={error} />
      {!loading && result && <ExploreChart result={result} typeOf={typeOf} />}
      {!loading && !result && !error && (
        <p className="text-sm text-muted">Pick your columns and press “Build chart”.</p>
      )}
    </div>
  )
}

function Select({ label, children, ...props }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-ink-soft">{label}</span>
      <select
        {...props}
        className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-ink-soft focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent-light disabled:bg-chip disabled:text-faint"
      >
        {children}
      </select>
    </label>
  )
}

function ExploreChart({ result, typeOf }) {
  const { settings, data, chart } = result
  if (data.length === 0) {
    return <p className="text-sm text-muted">No data to show for these choices.</p>
  }

  const xIsDate = typeOf[settings.x] === 'datetime'
  const formatX = xIsDate ? formatDate : (value) => (typeof value === 'number' ? formatNumber(value) : String(value))
  const yLabel = yAxisLabel(settings)
  const title = chart === 'scatter' ? `${settings.y} vs ${settings.x}` : `${yLabel} by ${settings.x}`
  // Bar and line charts get {label, value} points: Recharts copies each data
  // point's fields onto the drawn bar, so fields named "x"/"y" would overwrite
  // the bar's own position and nothing would be drawn.
  const points = data.map((point) => ({ label: point.x, value: point.y }))
  const table = { rows: points, xKey: 'label', yKey: 'value', xLabel: settings.x, yLabel, formatX }

  let subtitle = null
  if (chart === 'scatter' && data.length >= 1000) subtitle = 'Showing a random sample of 1,000 points'
  else if (chart === 'bar' && !xIsDate) subtitle = `Top ${data.length} groups, highest first`

  return (
    <ChartCard title={title} subtitle={subtitle} table={table}>
      {chart === 'scatter' && <ScatterChartView data={data} xLabel={settings.x} yLabel={settings.y} />}
      {chart === 'line' && (
        <LineChartView data={points} xLabel={settings.x} yLabel={yLabel} formatX={formatX} formatXTick={xIsDate ? formatDateShort : formatX} height={320} />
      )}
      {chart === 'bar' && (
        <BarChartView
          data={points}
          xLabel={settings.x}
          yLabel={yLabel}
          formatX={formatX}
          formatXTick={xIsDate ? formatDateShort : formatX}
          orientation={xIsDate ? 'vertical' : 'horizontal'}
          height={xIsDate ? 320 : undefined}
        />
      )}
    </ChartCard>
  )
}
