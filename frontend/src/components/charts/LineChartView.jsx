import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { allIntegers, formatTick } from '../../utils/format'
import ChartTooltip from './ChartTooltip'
import { ACCENT, ANIMATE, ANIMATION_MS, AXIS_LABEL, GRID, SURFACE, TICK } from './chartTheme'

/** A single-series line chart with a hover crosshair and tooltip. */
export default function LineChartView({
  data,
  xKey = 'label',
  yKey = 'value',
  xLabel,
  yLabel,
  formatX = String,
  formatXTick = formatX, // x-axis labels; can be shorter than the tooltip text
  height = 260,
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis
          dataKey={xKey}
          tick={TICK}
          tickFormatter={formatXTick}
          stroke={GRID}
          minTickGap={24}
          label={{ value: xLabel, position: 'insideBottom', offset: -12, ...AXIS_LABEL }}
        />
        <YAxis
          allowDecimals={!allIntegers(data, yKey)}
          tick={TICK}
          tickFormatter={formatTick}
          stroke={GRID}
          width={56}
          label={{ value: yLabel, angle: -90, position: 'insideLeft', ...AXIS_LABEL }}
        />
        <Tooltip
          cursor={{ stroke: '#a8a29e', strokeWidth: 1 }}
          content={<ChartTooltip xLabel={xLabel} yLabel={yLabel} formatX={formatX} />}
        />
        <Line
          type="monotone"
          dataKey={yKey}
          stroke={ACCENT}
          strokeWidth={2}
          dot={data.length <= 24 ? { r: 3, fill: ACCENT, strokeWidth: 0 } : false}
          activeDot={{ r: 5, fill: ACCENT, stroke: SURFACE, strokeWidth: 2 }}
          connectNulls
          animationDuration={ANIMATION_MS} isAnimationActive={ANIMATE}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
