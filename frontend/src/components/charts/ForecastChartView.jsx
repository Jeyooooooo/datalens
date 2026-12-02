import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatDate, formatDateShort, formatNumber, formatTick } from '../../utils/format'
import { ACCENT, ANIMATE, ANIMATION_MS, CURSOR_LINE, GRID, SURFACE, TICK, xAxisLabel, yAxisLabel } from './chartTheme'

/**
 * Combine history and forecast into one row per date. The forecast line starts
 * at the last actual value so the two lines join up.
 */
function forecastRows({ history, forecast }) {
  const rows = history.map((point) => ({ label: point.date, actual: point.value }))
  const last = rows[rows.length - 1]
  if (last) {
    last.predicted = last.actual
    last.band = [last.actual, last.actual]
  }
  for (const point of forecast) {
    rows.push({ label: point.date, predicted: point.value, band: [point.low, point.high] })
  }
  return rows
}

/** Actual values (solid), the forecast (dashed) and its likely range (shaded). */
export default function ForecastChartView({ result, xLabel, yLabel, height = 300 }) {
  const rows = forecastRows(result)
  return (
    <div>
      <Legend />
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={rows} margin={{ top: 8, right: 24, bottom: 24, left: 8 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="label"
            tick={TICK}
            tickFormatter={formatDateShort}
            stroke={GRID}
            minTickGap={24}
            label={xAxisLabel(xLabel)}
          />
          <YAxis
            tick={TICK}
            tickFormatter={formatTick}
            stroke={GRID}
            width={56}
            interval={0} // always show every number: skipping some makes the scale look uneven
            label={yAxisLabel(yLabel)}
          />
          <Tooltip cursor={{ stroke: CURSOR_LINE, strokeWidth: 1 }} content={<ForecastTooltip yLabel={yLabel} />} />
          <Area
            dataKey="band"
            stroke="none"
            fill={ACCENT}
            fillOpacity={0.15}
            isAnimationActive={ANIMATE}
            animationDuration={ANIMATION_MS}
          />
          <Line
            dataKey="actual"
            stroke={ACCENT}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5, fill: ACCENT, stroke: SURFACE, strokeWidth: 2 }}
            isAnimationActive={ANIMATE}
            animationDuration={ANIMATION_MS}
          />
          <Line
            dataKey="predicted"
            stroke={ACCENT}
            strokeWidth={2}
            strokeDasharray="6 4"
            dot={false}
            activeDot={{ r: 5, fill: ACCENT, stroke: SURFACE, strokeWidth: 2 }}
            isAnimationActive={ANIMATE}
            animationDuration={ANIMATION_MS}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function Legend() {
  return (
    <ul className="mb-2 flex flex-wrap gap-4 text-xs text-muted">
      <li className="flex items-center gap-1.5">
        <svg width="20" height="8" aria-hidden="true"><line x1="0" y1="4" x2="20" y2="4" stroke={ACCENT} strokeWidth="2" /></svg>
        Actual
      </li>
      <li className="flex items-center gap-1.5">
        <svg width="20" height="8" aria-hidden="true"><line x1="0" y1="4" x2="20" y2="4" stroke={ACCENT} strokeWidth="2" strokeDasharray="6 4" /></svg>
        Forecast
      </li>
      <li className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-5 rounded-sm bg-accent/15" aria-hidden="true" />
        Likely range
      </li>
    </ul>
  )
}

function ForecastTooltip({ active, payload, label, yLabel }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  const isForecast = row.actual === undefined
  return (
    <div className="card w-max max-w-56 px-3 py-2 text-xs whitespace-normal">
      <p className="font-medium text-ink">{formatDate(label)}</p>
      {isForecast ? (
        <>
          <p className="text-muted">
            Forecast {yLabel}: <span className="font-semibold text-ink">{formatNumber(row.predicted)}</span>
          </p>
          <p className="text-muted">
            Likely range: {formatNumber(row.band[0])} to {formatNumber(row.band[1])}
          </p>
        </>
      ) : (
        <p className="text-muted">
          {yLabel}: <span className="font-semibold text-ink">{formatNumber(row.actual)}</span>
        </p>
      )}
    </div>
  )
}
