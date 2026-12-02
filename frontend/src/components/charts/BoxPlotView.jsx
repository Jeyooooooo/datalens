import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber, formatTick } from '../../utils/format'
import { ACCENT, ACCENT_LIGHT as BOX_FILL, CURSOR_FILL, GRID, INK, TICK, xAxisLabel, yAxisLabel } from './chartTheme'

const MAX_BOX_WIDTH = 36
const MIN_GROUP_WIDTH = 84 // room for one group's name (12 letters) on the axis

/** Shorten long group names on the axis (the tooltip shows the full name). */
function truncate(text, max = 12) {
  const value = String(text)
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

/**
 * Box plots, one per group. Each row: { x, min, q1, median, q3, max, count, outliers }.
 *
 * Recharts has no box plot, so this draws one with a "range bar": the bar spans
 * min to max (the whiskers), and a custom shape draws the box (q1 to q3) and the
 * median line inside it.
 */
export default function BoxPlotView({ data, xLabel, yLabel, height = 320 }) {
  return (
    // Every group needs its name on the axis, so on narrow screens the chart scrolls sideways.
    <div className="overflow-x-auto overflow-y-hidden">
      <div style={{ minWidth: data.length * MIN_GROUP_WIDTH + 80 }}>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="x"
              tick={TICK}
              tickFormatter={(value) => truncate(value)}
              stroke={GRID}
              interval={0}
              label={xAxisLabel(xLabel)}
            />
            <YAxis
              tick={TICK}
              tickFormatter={formatTick}
              stroke={GRID}
              width={56}
              interval={0} // always show every number: skipping some makes the scale look uneven
              domain={['auto', 'auto']}
              label={yAxisLabel(yLabel)}
            />
            <Tooltip cursor={{ fill: CURSOR_FILL }} content={<BoxTooltip yLabel={yLabel} />} />
            <Bar dataKey={(row) => [row.min, row.max]} shape={<BoxShape />} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

/** Draws one box plot inside the area Recharts gives the min-max range bar. */
function BoxShape({ x, y, width, height, payload }) {
  const { min, q1, median, q3, max } = payload
  const span = max - min
  // Convert a data value to a pixel position: max is at the top (y), min at the bottom.
  const toY = (value) => (span === 0 ? y + height / 2 : y + ((max - value) / span) * height)
  const boxWidth = Math.min(width, MAX_BOX_WIDTH)
  const left = x + (width - boxWidth) / 2
  const center = x + width / 2
  const capHalf = boxWidth / 4

  return (
    <g>
      {/* Whiskers and their end caps */}
      <line x1={center} x2={center} y1={toY(max)} y2={toY(min)} stroke={ACCENT} strokeWidth={1.5} />
      <line x1={center - capHalf} x2={center + capHalf} y1={toY(max)} y2={toY(max)} stroke={ACCENT} strokeWidth={1.5} />
      <line x1={center - capHalf} x2={center + capHalf} y1={toY(min)} y2={toY(min)} stroke={ACCENT} strokeWidth={1.5} />
      {/* The box: the middle 50% of values */}
      <rect
        x={left}
        y={toY(q3)}
        width={boxWidth}
        height={Math.max(toY(q1) - toY(q3), 1)}
        rx={3}
        fill={BOX_FILL}
        stroke={ACCENT}
        strokeWidth={1.5}
      />
      {/* The median */}
      <line x1={left} x2={left + boxWidth} y1={toY(median)} y2={toY(median)} stroke={INK} strokeWidth={2} />
    </g>
  )
}

function BoxTooltip({ active, payload, yLabel }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  const lines = [
    ['Highest (typical)', row.max],
    ['Upper quartile', row.q3],
    ['Median', row.median],
    ['Lower quartile', row.q1],
    ['Lowest (typical)', row.min],
  ]
  return (
    <div className="card w-max max-w-56 px-3 py-2 text-xs whitespace-normal">
      <p className="font-medium text-ink">{row.x}</p>
      <p className="mb-1 text-muted">{yLabel}, {formatNumber(row.count)} rows</p>
      <dl className="grid grid-cols-[auto_auto] gap-x-3">
        {lines.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-mono font-medium text-ink">{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
      {row.outliers > 0 && <p className="mt-1 text-muted">{formatNumber(row.outliers)} outliers beyond the whiskers</p>}
    </div>
  )
}
