import { formatNumber } from '../../utils/format'

/** Tooltip content used by every chart: the X value, then "Y label: value". */
export default function ChartTooltip({ active, payload, label, xLabel, yLabel, formatX = String }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  // Scatter charts have no category label, so read X from the point itself.
  const xValue = label ?? point.x
  return (
    <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-stone-900">
        {xLabel ? `${xLabel}: ` : ''}
        {formatX(xValue)}
      </p>
      <p className="text-stone-600">
        {yLabel}: <span className="font-semibold text-stone-900">{formatNumber(payload[0].value)}</span>
      </p>
    </div>
  )
}
