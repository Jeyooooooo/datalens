import { useEffect, useState } from 'react'
import { forecast } from '../../api/client'
import ChartCard from '../../components/charts/ChartCard'
import ForecastChartView from '../../components/charts/ForecastChartView'
import ApiError from '../../components/ApiError'
import Dropdown from '../../components/Dropdown'
import Loader from '../../components/Loader'
import Notice from '../../components/Notice'
import { formatDate } from '../../utils/format'

const AGG_OPTIONS = [
  { value: 'mean', label: 'Average per period' },
  { value: 'sum', label: 'Total per period' },
]

/** Pick a numeric column and see its trend extended a few periods ahead. */
export default function ForecastSection({ datasetId, dateColumn, numericColumns }) {
  const [valueColumn, setValueColumn] = useState(numericColumns[0])
  const [agg, setAgg] = useState('mean')
  // Each response remembers which choice it answers. While the latest choice
  // has no response yet, we're loading (and keep showing the previous chart).
  const requestKey = `${valueColumn}|${agg}`
  const [state, setState] = useState({ key: null, result: null, error: null, notice: null })

  useEffect(() => {
    let cancelled = false
    const key = `${valueColumn}|${agg}`
    forecast({ dataset_id: datasetId, value_column: valueColumn, date_column: dateColumn, agg })
      .then((result) => !cancelled && setState({ key, result, error: null, notice: null }))
      .catch((err) => {
        if (cancelled) return
        // A 400 means this data can't be forecast (e.g. too few periods): a note, not an error.
        // Other errors keep the Error object, so a 404 (dataset gone) can offer to re-analyze.
        const isNotice = err.status === 400
        setState({ key, result: null, error: isNotice ? null : err, notice: isNotice ? err.message : null })
      })
    return () => {
      cancelled = true
    }
  }, [datasetId, dateColumn, valueColumn, agg])

  const { result, error, notice } = state
  const loading = state.key !== requestKey
  const aggLabel = agg === 'mean' ? 'Average' : 'Total'

  return (
    <section>
      <h2 className="mb-3 font-semibold text-ink">Forecast</h2>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="sm:w-60">
          <Dropdown
            label="Column"
            value={valueColumn}
            options={numericColumns.map((name) => ({ value: name, label: name }))}
            onChange={setValueColumn}
          />
        </div>
        <div className="sm:w-60">
          <Dropdown label="Measure" value={agg} options={AGG_OPTIONS} onChange={setAgg} />
        </div>
      </div>

      {loading && !result && <Loader message="Building forecast…" />}
      {error && <ApiError error={error} />}
      {notice && <Notice>{notice}</Notice>}
      {result && !error && !notice && (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          <ChartCard
            title={`${aggLabel} ${valueColumn} per ${result.unit}, with forecast`}
            subtitle="Straight-line trend. The shaded band is a rough 95% range."
            table={{
              rows: [
                ...result.history.map((p) => ({ label: p.date, value: p.value })),
                ...result.forecast.map((p) => ({ label: `${p.date} (forecast)`, value: p.value })),
              ],
              xKey: 'label',
              yKey: 'value',
              xLabel: `${result.unit[0].toUpperCase()}${result.unit.slice(1)} starting`,
              yLabel: `${aggLabel} ${valueColumn}`,
              formatX: (label) => label.replace(/^\d{4}-\d{2}-\d{2}/, (date) => formatDate(date)),
            }}
          >
            {/* Short axis label: a long one gets cut off along the chart's height. */}
            <ForecastChartView result={result} xLabel={dateColumn} yLabel={`${agg === 'mean' ? 'Avg' : 'Total'} ${valueColumn}`} />
          </ChartCard>
          <p className="mt-3 max-w-3xl text-sm text-ink-soft">{result.summary}</p>
        </div>
      )}
    </section>
  )
}
