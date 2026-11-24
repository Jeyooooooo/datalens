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
import { formatDate, formatNumber, formatTick } from '../../utils/format'
import { ACCENT, ANIMATE, ANIMATION_MS, AXIS_LABEL, GRID, SURFACE, TICK } from './chartTheme'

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
        <ComposedChart data={rows} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="label"
            tick={TICK}
            tickFormatter={formatDate}
            stroke={GRID}
            minTickGap={24}
            label={{ value: xLabel, position: 'insideBottom', offset: -12, ...AXIS_LABEL }}
          />
          <YAxis
            tick={TICK}
            tickFormatter={formatTick}
            stroke={GRID}
            width={56}
            label={{ value: yLabel, angle: -90, position: 'insideLeft', ...AXIS_LABEL }}
          />
          <Tooltip cursor={{ stroke: '#a8a29e', strokeWidth: 1 }} content={<ForecastTooltip yLabel={yLabel} />} />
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
    <ul className="mb-2 flex flex-wrap gap-4 text-xs text-stone-600">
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
    <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-stone-900">{formatDate(label)}</p>
      {isForecast ? (
        <>
          <p className="text-stone-600">
            Forecast {yLabel}: <span className="font-semibold text-stone-900">{formatNumber(row.predicted)}</span>
          </p>
          <p className="text-stone-500">
            Likely range: {formatNumber(row.band[0])} to {formatNumber(row.band[1])}
          </p>
        </>
      ) : (
        <p className="text-stone-600">
          {yLabel}: <span className="font-semibold text-stone-900">{formatNumber(row.actual)}</span>
        </p>
      )}
    </div>
  )
}
