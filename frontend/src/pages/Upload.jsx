import Papa from 'papaparse'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { analyzeFile, analyzeSample } from '../api/client'
import DataPreview from '../components/DataPreview'
import Dropzone from '../components/Dropzone'
import ErrorMessage from '../components/ErrorMessage'
import { AnalysisLoader } from '../components/Loader'
import Notice from '../components/Notice'
import SampleGallery from '../components/SampleGallery'
import { DEFAULT_SAMPLE, sampleSource } from '../data/samples'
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
  const runSample = (id) => run(() => analyzeSample(id), sampleSource(id))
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
      <div className="page-width py-12">
        <AnalysisLoader status={status} />
      </div>
    )
  }

  return (
    <div className="page-width flex flex-col gap-6 py-10">
      <div>
        <h1 className="text-3xl font-bold text-ink sm:text-4xl">Upload your data</h1>
        <p className="mt-1 text-muted">Choose a CSV file to preview it, then run the analysis.</p>
      </div>

      {redirectedFromAnalysis && !file && (
        <Notice>
          <span className="font-medium text-ink">There's no analysis yet.</span> Upload a CSV file below,
          or{' '}
          <button
            type="button"
            onClick={() => runSample(DEFAULT_SAMPLE)}
            className="font-medium text-accent-dark underline hover:no-underline"
          >
            try the sample data
          </button>
          , to see the Analysis page.
        </Notice>
      )}

      <ErrorMessage message={fileError} />
      <ErrorMessage message={error} />

      {!file && (
        // Side by side on wide screens: your own file on the left, samples on the right.
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 xl:gap-12">
          <div className="flex flex-col">
            <Dropzone onFile={handleFile} onError={setFileError} />
            <PrivacyNote />
          </div>
          <SampleGallery onPick={runSample} />
        </div>
      )}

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

/** A short reminder, right by the upload box, about what data to upload. */
function PrivacyNote() {
  return (
    <p className="mt-3 flex items-start gap-2 text-sm text-muted">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
      >
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      <span>
        <span className="font-medium text-ink-soft">Please use public or anonymized data.</span> Don’t upload
        personal or confidential information. Files are kept in memory for 30 minutes, then deleted, and
        are never saved to disk.
      </span>
    </p>
  )
}
