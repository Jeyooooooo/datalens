import { useEffect, useState } from 'react'
import { explore } from '../../api/client'
import CardColumns from '../../components/CardColumns'
import ChartCard from '../../components/charts/ChartCard'
import LineChartView from '../../components/charts/LineChartView'
import ApiError from '../../components/ApiError'
import InsightList from '../../components/InsightList'
import Loader from '../../components/Loader'
import { formatDate, formatDateShort } from '../../utils/format'
import ForecastSection from './ForecastSection'

const MAX_TREND_CHARTS = 6

/**
 * Time-based view, using the first date column: trend insights, a forecast,
 * rows over time, and the average of each numeric column over time.
 */
export default function TrendsTab({ analysis }) {
  const dateColumn = analysis.columns.find((column) => column.type === 'datetime')
  const numericNames = analysis.columns
    .filter((column) => column.type === 'numeric' && !column.is_id) // an ID's average is meaningless
    .slice(0, MAX_TREND_CHARTS)
    .map((column) => column.name)
  const trendInsights = analysis.insights.filter((insight) => insight.category === 'trend')

  const { series, loading, error } = useAveragesOverTime(
    analysis.dataset_id,
    dateColumn.name,
    numericNames,
  )

  return (
    <div className="flex flex-col gap-8">
      {trendInsights.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold text-ink">Trend insights</h2>
          <InsightList insights={trendInsights} grouped={false} wide />
        </section>
      )}

      {numericNames.length > 0 && (
        <ForecastSection
          datasetId={analysis.dataset_id}
          dateColumn={dateColumn.name}
          numericColumns={numericNames}
        />
      )}

      <section>
        <h2 className="mb-3 font-semibold text-ink">Over time, by {dateColumn.name}</h2>
        <CardColumns>
          <ChartCard
            title="Number of rows over time"
            table={{ rows: dateColumn.chart.data, xKey: 'label', yKey: 'value', xLabel: 'Period starting', yLabel: 'Rows', formatX: formatDate }}
          >
            <LineChartView data={dateColumn.chart.data} xLabel={dateColumn.name} yLabel="Rows" formatX={formatDate} formatXTick={formatDateShort} />
          </ChartCard>

          {series.map(({ column, data }) => (
            <ChartCard
              key={column}
              title={`Average ${column} over time`}
              table={{ rows: data, xKey: 'label', yKey: 'value', xLabel: 'Period starting', yLabel: `Average ${column}`, formatX: formatDate }}
            >
              <LineChartView data={data} xLabel={dateColumn.name} yLabel={`Avg ${column}`} formatX={formatDate} formatXTick={formatDateShort} />
            </ChartCard>
          ))}
        </CardColumns>
        {loading && <Loader message="Loading trend charts…" />}
        {error && <div className="mt-4"><ApiError error={error} /></div>}
      </section>
    </div>
  )
}

/** Fetch the mean of each numeric column per time period. */
function useAveragesOverTime(datasetId, dateColumn, numericNames) {
  const [state, setState] = useState({ series: [], loading: numericNames.length > 0, error: null })
  const namesKey = numericNames.join('\u0000') // a stable dependency for the effect

  useEffect(() => {
    const names = namesKey ? namesKey.split('\u0000') : []
    if (names.length === 0) return
    let cancelled = false // ignore results if the user leaves the tab

    Promise.all(
      names.map((column) =>
        explore({ dataset_id: datasetId, x: dateColumn, y: column, agg: 'mean', chart: 'line' })
          // Rename to {label, value}, the keys the chart components use.
          .then((result) => ({
            column,
            data: result.data.map((point) => ({ label: point.x, value: point.y })),
          })),
      ),
    )
      .then((series) => !cancelled && setState({ series, loading: false, error: null }))
      .catch((err) => !cancelled && setState({ series: [], loading: false, error: err }))

    return () => {
      cancelled = true
    }
  }, [datasetId, dateColumn, namesKey])

  return state
}
