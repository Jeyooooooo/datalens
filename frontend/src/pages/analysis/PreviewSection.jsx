import { useState } from 'react'
import { getRows } from '../../api/client'
import DataPreview from '../../components/DataPreview'
import ApiError from '../../components/ApiError'
import { formatNumber } from '../../utils/format'

const PAGE_SIZE = 10
const MAX_CUSTOM_ROWS = 100 // the API's limit per request

const MODES = [
  { id: 'first', label: `First ${PAGE_SIZE}` },
  { id: 'last', label: `Last ${PAGE_SIZE}` },
  { id: 'custom', label: 'Custom range' },
]

/** Explain what's wrong with a custom range, or return null if it's valid. */
function rangeProblem(from, to, totalRows) {
  if (!Number.isInteger(from) || !Number.isInteger(to)) return 'Enter whole row numbers.'
  if (from < 1 || to < 1) return 'Row numbers start at 1.'
  if (from > totalRows) return `This dataset has only ${formatNumber(totalRows)} rows.`
  if (to < from) return '"To" must be the same as or after "From".'
  if (to - from + 1 > MAX_CUSTOM_ROWS) return `Show up to ${MAX_CUSTOM_ROWS} rows at a time.`
  return null
}

/** Data preview with a choice of first rows, last rows, or a custom range. */
export default function PreviewSection({ analysis }) {
  const totalRows = analysis.overview.rows
  const columns = analysis.columns.map((column) => column.name)
  // The first rows come with the analysis; other ranges are fetched on demand.
  const firstRows = { start: 1, rows: analysis.preview }

  const [mode, setMode] = useState('first')
  const [shown, setShown] = useState(firstRows)
  const [from, setFrom] = useState('1')
  const [to, setTo] = useState(String(Math.min(PAGE_SIZE, totalRows)))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function load(start, count) {
    setLoading(true)
    setError(null)
    try {
      const result = await getRows(analysis.dataset_id, start, count)
      setShown({ start: result.start, rows: result.rows })
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  function chooseMode(next) {
    setMode(next)
    setError(null)
    if (next === 'first') setShown(firstRows)
    if (next === 'last') load(Math.max(1, totalRows - PAGE_SIZE + 1), PAGE_SIZE)
  }

  const fromNumber = Number(from)
  const toNumber = Number(to)
  const problem = rangeProblem(fromNumber, toNumber, totalRows)

  function showCustom(event) {
    event.preventDefault()
    if (!problem) load(fromNumber, Math.min(toNumber, totalRows) - fromNumber + 1)
  }

  const end = shown.start + shown.rows.length - 1

  return (
    <section>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-semibold text-ink">
          Rows {formatNumber(shown.start)}–{formatNumber(end)}{' '}
          <span className="font-normal text-muted">of {formatNumber(totalRows)}</span>
        </h2>
        <div role="group" aria-label="Which rows to show" className="flex rounded-lg border border-line-strong bg-surface p-0.5 text-sm">
          {MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={mode === option.id}
              onClick={() => chooseMode(option.id)}
              className={`grow rounded-md px-3 py-1.5 font-medium ${
                mode === option.id ? 'bg-accent text-white' : 'text-muted hover:bg-chip'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'custom' && (
        <form onSubmit={showCustom} className="mb-3 flex flex-wrap items-end gap-3 card p-3">
          <RowInput label="From row" value={from} onChange={setFrom} max={totalRows} />
          <RowInput label="To row" value={to} onChange={setTo} max={totalRows} />
          <button
            type="submit"
            disabled={Boolean(problem) || loading}
            className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            Show rows
          </button>
          <p className="basis-full text-xs text-muted">
            {problem ?? `Up to ${MAX_CUSTOM_ROWS} rows at a time.`}
          </p>
        </form>
      )}

      <ApiError error={error} />
      <div className={loading ? 'opacity-50 transition-opacity' : ''}>
        <DataPreview rows={shown.rows} columns={columns} startRow={shown.start} />
      </div>
    </section>
  )
}

function RowInput({ label, value, onChange, max }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-ink-soft">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        // 16px text on phones: iPhones zoom the page when a smaller input is tapped.
        className="w-28 rounded-lg text-base sm:text-sm border border-line-strong px-3 py-2 font-mono tabular-nums text-ink-soft focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent-light"
      />
    </label>
  )
}
