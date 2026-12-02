import CopyButton from '../../components/CopyButton'
import Notice from '../../components/Notice'
import { SUMWHERE_URL } from '../../data/links'
import { baseName, cleaningScript, downloadFile } from '../../utils/exportReport'

const PRIORITY_STYLES = {
  high: 'bg-accent text-white',
  medium: 'bg-accent-light text-accent-dark',
  low: 'bg-chip text-muted',
}

export default function CleaningTab({ analysis }) {
  const suggestions = analysis.cleaning ?? []

  if (suggestions.length === 0) {
    return <Notice>No cleaning needed: no duplicates, gaps or inconsistent values were found.</Notice>
  }

  function downloadScript() {
    downloadFile(`clean_${baseName(analysis.filename)}.py`, cleaningScript(analysis), 'text/x-python')
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          {suggestions.length} suggestion{suggestions.length === 1 ? '' : 's'}, most important
          first. Each one comes with the pandas code that applies it.
        </p>
        <button
          type="button"
          onClick={downloadScript}
          className="shrink-0 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-accent"
        >
          Download cleaning script (.py)
        </button>
      </div>

      <SumwhereTip />

      <ol className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-x-4">
        {suggestions.map((item, index) => (
          <li key={index} className="card p-4">
            {/* On phones the badge goes on top, so the code gets the card's full width. */}
            <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
              <span className={`label-mono mt-0.5 h-fit w-16 shrink-0 rounded px-1.5 py-0.5 text-center ${PRIORITY_STYLES[item.priority]}`}>
                {item.priority}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{item.issue}</p>
                <p className="mt-1 text-sm text-muted">{item.suggestion}</p>
                <div className="mt-3 flex items-start gap-2">
                  <pre className="min-w-0 flex-1 overflow-x-auto wrap-anywhere whitespace-pre-wrap sm:whitespace-pre rounded-lg bg-ink px-3 py-2 text-xs text-white/90">
                    <code>{item.code}</code>
                  </pre>
                  <CopyButton text={item.code} />
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <p className="text-xs text-muted">
        These are suggestions based on simple rules. Check that each one makes sense for your
        data before applying it.
      </p>
    </div>
  )
}

/** Points people who clean data in Excel or SQL to the companion site. */
function SumwhereTip() {
  return (
    <aside className="flex flex-col gap-3 rounded-lg border border-dashed border-accent/50 bg-accent-light/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-ink-soft">
        <span className="font-medium text-ink">Cleaning in Excel or SQL instead?</span> SumWhere lists the
        formulas and queries for common data tasks.
      </p>
      <a
        href={SUMWHERE_URL}
        target="_blank"
        rel="noreferrer"
        className="press group shrink-0 self-start rounded-lg border border-accent bg-surface px-4 py-2 text-sm font-medium text-accent-dark transition-colors hover:bg-accent hover:text-white sm:self-auto"
      >
        Open SumWhere{' '}
        <span className="inline-block transition-transform group-hover:translate-x-0.5" aria-hidden="true">↗</span>
      </a>
    </aside>
  )
}
