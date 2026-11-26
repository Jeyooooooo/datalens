import Papa from 'papaparse'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { analyzeFile, analyzeSample } from '../api/client'
import DataPreview from '../components/DataPreview'
import Dropzone from '../components/Dropzone'
import ErrorMessage from '../components/ErrorMessage'
import { AnalysisLoader } from '../components/Loader'
import Notice from '../components/Notice'
import { useRunAnalysis } from '../hooks/useRunAnalysis'
import { formatNumber } from '../utils/format'

const PREVIEW_ROWS = 10

/** Read the file in the browser to show a quick preview before uploading. */
function parsePreview(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) =>
        resolve({
          columns: results.meta.fields ?? [],
          rows: results.data.slice(0, PREVIEW_ROWS),
          rowCount: results.data.length,
        }),
      error: reject,
    })
  })
}

export default function Upload() {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [fileError, setFileError] = useState(null)
  const { run, status, error, isLoading } = useRunAnalysis()
  // Set when the Analysis page redirected here because there was nothing to show yet.
  const redirectedFromAnalysis = useLocation().state?.noAnalysis === true

  async function handleFile(newFile) {
    setFile(newFile)
    setPreview(null)
    setFileError(null)
    try {
      const result = await parsePreview(newFile)
      if (result.columns.length === 0) {
        setFileError('This file seems to be empty or has no column headers.')
      }
      setPreview(result)
    } catch {
      // The server gives the definitive answer; the preview is just a convenience.
      setFileError('Could not preview this file, but you can still try to analyze it.')
    }
  }

  function reset() {
    setFile(null)
    setPreview(null)
    setFileError(null)
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <AnalysisLoader status={status} />
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
      <div>
        <h1 className="text-2xl font-bold text-ink">Upload your data</h1>
        <p className="mt-1 text-muted">Choose a CSV file to preview it, then run the analysis.</p>
      </div>

      {redirectedFromAnalysis && !file && (
        <Notice>
          <span className="font-medium text-ink">There's no analysis yet.</span> Upload a CSV file below,
          or{' '}
          <button
            type="button"
            onClick={() => run(analyzeSample, { kind: 'sample' })}
            className="font-medium text-accent-dark underline hover:no-underline"
          >
            try the sample data
          </button>
          , to see the Analysis page.
        </Notice>
      )}

      {!file && <Dropzone onFile={handleFile} onError={setFileError} />}
      <ErrorMessage message={fileError} />
      <ErrorMessage message={error} />

      {file && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="break-all font-medium text-ink">{file.name}</p>
              {preview && (
                <p className="text-sm text-muted">
                  {formatNumber(preview.rowCount)} rows · {formatNumber(preview.columns.length)} columns
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={reset}
                className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium text-ink-soft hover:bg-chip"
              >
                Choose another file
              </button>
              <button
                type="button"
                onClick={() => run(() => analyzeFile(file), { kind: 'file', file })}
                className="rounded-lg bg-ink px-5 py-2 text-sm font-medium text-white hover:bg-accent"
              >
                Analyze
              </button>
            </div>
          </div>

          {preview?.rows.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-semibold text-ink-soft">
                Preview (first {Math.min(PREVIEW_ROWS, preview.rowCount)} rows)
              </h2>
              <DataPreview rows={preview.rows} columns={preview.columns} />
            </div>
          )}
        </section>
      )}
    </div>
  )
}
