import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import { formatNumber, formatTick } from '../../utils/format'
import ChartTooltip from './ChartTooltip'
import { ACCENT, ANIMATE, ANIMATION_MS, AXIS_LABEL, GRID, TICK } from './chartTheme'

/** A scatter plot of {x, y} points. Semi-transparent so overlapping points show. */
export default function ScatterChartView({ data, xLabel, yLabel, height = 320 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
        <CartesianGrid stroke={GRID} />
        <XAxis
          type="number"
          dataKey="x"
          name={xLabel}
          tick={TICK}
          tickFormatter={formatTick}
          stroke={GRID}
          domain={['auto', 'auto']}
          label={{ value: xLabel, position: 'insideBottom', offset: -12, ...AXIS_LABEL }}
        />
        <YAxis
          type="number"
          dataKey="y"
          name={yLabel}
          tick={TICK}
          tickFormatter={formatTick}
          stroke={GRID}
          width={56}
          domain={['auto', 'auto']}
          label={{ value: yLabel, angle: -90, position: 'insideLeft', ...AXIS_LABEL }}
        />
        {/* Fixed marker size: area 64 ≈ 9px across. */}
        <ZAxis range={[64, 64]} />
        <Tooltip
          cursor={{ strokeDasharray: '3 3' }}
          content={<ChartTooltip xLabel={xLabel} yLabel={yLabel} formatX={formatNumber} />}
        />
        <Scatter data={data} fill={ACCENT} fillOpacity={0.55} animationDuration={ANIMATION_MS} isAnimationActive={ANIMATE} />
      </ScatterChart>
    </ResponsiveContainer>
  )
}
