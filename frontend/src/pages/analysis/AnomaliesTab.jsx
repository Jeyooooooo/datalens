import { useEffect, useState } from 'react'
import { detectAnomalies } from '../../api/client'
import CardColumns from '../../components/CardColumns'
import ApiError from '../../components/ApiError'
import Loader from '../../components/Loader'
import Notice from '../../components/Notice'
import { formatCell, formatNumber } from '../../utils/format'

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
    <div className="flex flex-col gap-4">
      <div>
        <p className="font-medium text-ink">{result.summary}</p>
        <p className="mt-1 max-w-4xl text-sm text-muted">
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
        <CardColumns>
          {result.anomalies.map((anomaly) => (
            <AnomalyCard key={anomaly.row} anomaly={anomaly} />
          ))}
        </CardColumns>
      )}
      {result.anomaly_count > result.anomalies.length && (
        <p className="text-xs text-muted">
          Showing the {result.anomalies.length} most unusual of {formatNumber(result.anomaly_count)} flagged rows.
        </p>
      )}
    </div>
  )
}

function AnomalyCard({ anomaly }) {
  return (
    <article className="card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold text-ink">Row {formatNumber(anomaly.row)}</h3>
        <ScoreBar score={anomaly.score} />
      </div>
      <p className="mt-1 text-sm text-ink-soft">{anomaly.explanation}</p>
      <details className="mt-1 text-xs text-muted">
        <summary className="cursor-pointer py-1.5 select-none hover:text-ink">Show full row</summary>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
          {Object.entries(anomaly.values).map(([column, value]) => (
            <div key={column} className="min-w-0">
              <dt className="wrap-anywhere text-muted">{column}</dt>
              <dd className="wrap-anywhere font-medium text-ink-soft">{formatCell(value)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </article>
  )
}

/** Anomaly score from 0 to 1 as a small bar with the number beside it. */
function ScoreBar({ score }) {
  return (
    <span className="flex items-center gap-2 text-xs text-muted">
      Anomaly score
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${score * 100}%` }} />
      </span>
      <span className="font-medium font-mono tabular-nums text-ink-soft">{score.toFixed(2)}</span>
    </span>
  )
}
