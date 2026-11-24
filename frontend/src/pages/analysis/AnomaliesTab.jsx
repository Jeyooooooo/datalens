import { useEffect, useState } from 'react'
import { detectAnomalies } from '../../api/client'
import ApiError from '../../components/ApiError'
import Loader from '../../components/Loader'
import Notice from '../../components/Notice'
import { formatNumber } from '../../utils/format'

/** Unusual rows found by an Isolation Forest (fetched when the tab opens). */
export default function AnomaliesTab({ analysis }) {
  const [state, setState] = useState({ result: null, loading: true, error: null, notice: null })

  useEffect(() => {
    let cancelled = false
    detectAnomalies(analysis.dataset_id)
      .then((result) => !cancelled && setState({ result, loading: false, error: null, notice: null }))
      .catch((err) => {
        if (cancelled) return
        // A 400 means the data isn't suitable (e.g. too few rows): a note, not an error.
        // Other errors keep the Error object, so a 404 (dataset gone) can offer to re-analyze.
        const isNotice = err.status === 400
        setState({ result: null, loading: false, error: isNotice ? null : err, notice: isNotice ? err.message : null })
      })
    return () => {
      cancelled = true
    }
  }, [analysis.dataset_id])

  const { result, loading, error, notice } = state
  if (loading) return <Loader message="Looking for unusual rows…" />
  if (error) return <ApiError error={error} />
  if (notice) return <Notice>{notice}</Notice>

  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <div>
        <p className="font-medium text-stone-900">{result.summary}</p>
        <p className="mt-1 text-sm text-stone-500">
          Found with an Isolation Forest, which flags rows that are easy to separate from the
          rest, including rows whose combination of values is rare. &ldquo;Typical&rdquo; means the
          middle 90% of values.
          {result.rows_skipped > 0 &&
            ` ${formatNumber(result.rows_skipped)} rows with missing numbers were skipped.`}
        </p>
      </div>

      {result.anomalies.length === 0 ? (
        <Notice>No unusual rows were found.</Notice>
      ) : (
        <ol className="flex flex-col gap-3">
          {result.anomalies.map((anomaly) => (
            <AnomalyCard key={anomaly.row} anomaly={anomaly} />
          ))}
        </ol>
      )}
      {result.anomaly_count > result.anomalies.length && (
        <p className="text-xs text-stone-500">
          Showing the {result.anomalies.length} most unusual of {formatNumber(result.anomaly_count)} flagged rows.
        </p>
      )}
    </div>
  )
}

function AnomalyCard({ anomaly }) {
  return (
    <li className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold text-stone-900">Row {formatNumber(anomaly.row)}</h3>
        <ScoreBar score={anomaly.score} />
      </div>
      <p className="mt-1 text-sm text-stone-700">{anomaly.explanation}</p>
      <details className="mt-2 text-xs text-stone-600">
        <summary className="cursor-pointer select-none hover:text-stone-900">Show full row</summary>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
          {Object.entries(anomaly.values).map(([column, value]) => (
            <div key={column} className="min-w-0">
              <dt className="truncate text-stone-500">{column}</dt>
              <dd className="truncate font-medium text-stone-800">
                {value === null ? '–' : typeof value === 'number' ? formatNumber(value) : String(value)}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </li>
  )
}

/** Anomaly score from 0 to 1 as a small bar with the number beside it. */
function ScoreBar({ score }) {
  return (
    <span className="flex items-center gap-2 text-xs text-stone-500">
      Anomaly score
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${score * 100}%` }} />
      </span>
      <span className="font-medium tabular-nums text-stone-800">{score.toFixed(2)}</span>
    </span>
  )
}
