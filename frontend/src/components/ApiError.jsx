import { Link } from 'react-router'
import { useReanalyze } from '../hooks/useReanalyze'
import ErrorMessage from './ErrorMessage'

/**
 * Show an error from an API call. A 404 means the server no longer has the
 * dataset (it restarted, or 30 minutes passed), so offer to re-run the analysis.
 */
export default function ApiError({ error }) {
  if (!error) return null
  if (error.status === 404) return <DatasetExpired />
  return <ErrorMessage message={error.message} />
}

function DatasetExpired() {
  const { canReanalyze, reanalyze, running, error, isSample, filename } = useReanalyze()
  const buttonClass =
    'mt-3 inline-block rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-accent disabled:cursor-wait disabled:opacity-60'

  return (
    <div role="alert" className="rounded-lg border border-warning-line bg-warning-bg px-4 py-3 text-sm text-warning-ink">
      <p className="font-semibold">This data is no longer on the server.</p>
      <p className="mt-1">
        Uploaded data is kept for 30 minutes, and is cleared when the server restarts.
        {canReanalyze
          ? ' Run the analysis again to continue where you left off.'
          : ' Please upload the file again to continue.'}
      </p>
      {canReanalyze ? (
        <button type="button" onClick={reanalyze} disabled={running} className={buttonClass}>
          {running ? 'Analyzing…' : isSample ? 'Reload sample data' : `Re-analyze ${filename}`}
        </button>
      ) : (
        <Link to="/upload" className={buttonClass}>
          Upload the file again
        </Link>
      )}
      {error && <p className="mt-2 text-danger-ink">{error}</p>}
    </div>
  )
}
