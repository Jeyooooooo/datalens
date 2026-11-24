import CopyButton from '../../components/CopyButton'
import Notice from '../../components/Notice'
import { baseName, cleaningScript, downloadFile } from '../../utils/exportReport'

const PRIORITY_STYLES = {
  high: 'bg-accent text-white',
  medium: 'bg-accent-light text-accent-dark',
  low: 'bg-stone-100 text-stone-600',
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
    <div className="flex max-w-4xl flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-stone-600">
          {suggestions.length} suggestion{suggestions.length === 1 ? '' : 's'}, most important
          first. Each one comes with the pandas code that applies it.
        </p>
        <button
          type="button"
          onClick={downloadScript}
          className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-dark"
        >
          Download cleaning script (.py)
        </button>
      </div>

      <ol className="flex flex-col gap-3">
        {suggestions.map((item, index) => (
          <li key={index} className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 shrink-0 rounded px-2 py-0.5 text-xs font-medium capitalize ${PRIORITY_STYLES[item.priority]}`}>
                {item.priority}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-stone-900">{item.issue}</p>
                <p className="mt-1 text-sm text-stone-600">{item.suggestion}</p>
                <div className="mt-3 flex items-start gap-2">
                  <pre className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-stone-900 px-3 py-2 text-xs text-stone-100">
                    <code>{item.code}</code>
                  </pre>
                  <CopyButton text={item.code} />
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <p className="text-xs text-stone-500">
        These are suggestions based on simple rules. Check that each one makes sense for your
        data before applying it.
      </p>
    </div>
  )
}
