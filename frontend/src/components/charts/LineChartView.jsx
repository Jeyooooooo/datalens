import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { allIntegers, formatTick } from '../../utils/format'
import ChartTooltip from './ChartTooltip'
import { ACCENT, ANIMATE, ANIMATION_MS, CURSOR_LINE, GRID, SURFACE, TICK, xAxisLabel, yAxisLabel } from './chartTheme'

/**
 * A single-series line chart with a hover crosshair and tooltip.
 * variant="area" fills the space under the line (an area chart).
 */
export default function LineChartView({
  data,
  xKey = 'label',
  yKey = 'value',
  xLabel,
  yLabel,
  formatX = String,
  formatXTick = formatX, // x-axis labels; can be shorter than the tooltip text
  height = 260,
  variant = 'line',
  animate = ANIMATE, // false for printing, so the PDF never catches a half-drawn chart
}) {
  const series = {
    type: 'monotone',
    dataKey: yKey,
    stroke: ACCENT,
    strokeWidth: 2,
    activeDot: { r: 5, fill: ACCENT, stroke: SURFACE, strokeWidth: 2 },
    connectNulls: true,
    animationDuration: ANIMATION_MS,
    isAnimationActive: animate,
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 24, bottom: 24, left: 8 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis
          dataKey={xKey}
          tick={TICK}
          tickFormatter={formatXTick}
          stroke={GRID}
          minTickGap={24}
          label={xAxisLabel(xLabel)}
        />
        <YAxis
          allowDecimals={!allIntegers(data, yKey)}
          tick={TICK}
          tickFormatter={formatTick}
          stroke={GRID}
          width={56}
          interval={0} // always show every number: skipping some makes the scale look uneven
          label={yAxisLabel(yLabel)}
        />
        <Tooltip
          cursor={{ stroke: CURSOR_LINE, strokeWidth: 1 }}
          content={<ChartTooltip xLabel={xLabel} yLabel={yLabel} formatX={formatX} />}
        />
        {variant === 'area' ? (
          <Area {...series} fill={ACCENT} fillOpacity={0.15} dot={false} />
        ) : (
          <Line {...series} dot={data.length <= 24 ? { r: 3, fill: ACCENT, strokeWidth: 0 } : false} />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  )
}
