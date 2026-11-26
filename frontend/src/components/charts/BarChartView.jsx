import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { allIntegers, formatTick } from '../../utils/format'
import ChartTooltip from './ChartTooltip'
import {
  ACCENT,
  ANIMATE,
  ANIMATION_MS,
  AXIS_LABEL,
  BAR_RADIUS_RIGHT,
  BAR_RADIUS_UP,
  CURSOR_FILL,
  GRID,
  MAX_BAR_SIZE,
  TICK,
} from './chartTheme'

const ROW_HEIGHT = 30 // per bar, for horizontal charts

/** Shorten long category names on the axis (the tooltip shows the full name). */
function truncate(text, max = 14) {
  const value = String(text)
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

/**
 * A single-series bar chart.
 * - orientation "horizontal": categories down the side, good for long names.
 * - orientation "vertical": columns, good for histograms and time periods.
 */
export default function BarChartView({
  data,
  xKey = 'label',
  yKey = 'value',
  xLabel,
  yLabel,
  orientation = 'vertical',
  formatX = String,
  formatXTick = formatX, // x-axis labels; can be shorter than the tooltip text
  height,
  animate = ANIMATE, // false for printing, so the PDF never catches a half-drawn chart
}) {
  const horizontal = orientation === 'horizontal'
  const wholeNumbers = allIntegers(data, yKey) // avoid ticks like "0.5 rows"
  const chartHeight = height ?? (horizontal ? data.length * ROW_HEIGHT + 60 : 260)
  const tooltip = (
    <Tooltip
      cursor={{ fill: CURSOR_FILL }}
      content={<ChartTooltip xLabel={xLabel} yLabel={yLabel} formatX={formatX} />}
    />
  )

  if (horizontal) {
    return (
      <ResponsiveContainer width="100%" height={chartHeight}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 24, left: 8 }}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis
            type="number"
            allowDecimals={!wholeNumbers}
            tick={TICK}
            tickFormatter={formatTick}
            stroke={GRID}
            label={{ value: yLabel, position: 'insideBottom', offset: -12, ...AXIS_LABEL }}
          />
          <YAxis
            type="category"
            dataKey={xKey}
            width={110}
            tick={TICK}
            tickFormatter={(value) => truncate(formatX(value))}
            stroke={GRID}
            interval={0}
            label={{ value: xLabel, angle: -90, position: 'insideLeft', ...AXIS_LABEL }}
          />
          {tooltip}
          <Bar dataKey={yKey} fill={ACCENT} radius={BAR_RADIUS_RIGHT} maxBarSize={MAX_BAR_SIZE} animationDuration={ANIMATION_MS} isAnimationActive={animate} />
        </BarChart>
      </ResponsiveContainer>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={chartHeight}>
      <BarChart data={data} margin={{ top: 4, right: 20, bottom: 24, left: 8 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis
          dataKey={xKey}
          tick={TICK}
          tickFormatter={formatXTick}
          stroke={GRID}
          // Skip labels that would overlap (e.g. histograms with many bins).
          interval="preserveStartEnd"
          minTickGap={12}
          label={{ value: xLabel, position: 'insideBottom', offset: -12, ...AXIS_LABEL }}
        />
        <YAxis
          allowDecimals={!wholeNumbers}
          tick={TICK}
          tickFormatter={formatTick}
          stroke={GRID}
          width={56}
          label={{ value: yLabel, angle: -90, position: 'insideLeft', ...AXIS_LABEL }}
        />
        {tooltip}
        <Bar dataKey={yKey} fill={ACCENT} radius={BAR_RADIUS_UP} maxBarSize={MAX_BAR_SIZE * 2} animationDuration={ANIMATION_MS} isAnimationActive={animate} />
      </BarChart>
    </ResponsiveContainer>
  )
}
