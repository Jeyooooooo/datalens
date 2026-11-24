import { useEffect } from 'react'
import { Link } from 'react-router'
import { analyzeSample, checkHealth } from '../api/client'
import ErrorMessage from '../components/ErrorMessage'
import { AnalysisLoader } from '../components/Loader'
import { useRunAnalysis } from '../hooks/useRunAnalysis'

const SAMPLE_SOURCE = { kind: 'sample' }

const steps = [
  { title: 'Upload a CSV', text: 'Drag in any CSV file up to 5 MB. Nothing is stored permanently.' },
  { title: 'Get an instant profile', text: 'See every column’s type, missing values, statistics and a chart.' },
  { title: 'Read the insights', text: 'Plain-language findings: trends, outliers, correlations and data quality issues.' },
]

export default function Landing() {
  const { run, status, error, isLoading } = useRunAnalysis()

  // Quietly wake the server so it's ready by the time the user uploads.
  useEffect(() => {
    checkHealth().catch(() => {})
  }, [])

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:py-20">
      <section className="text-center">
        <h1 className="text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl">
          Understand your data <span className="text-accent">in seconds</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-stone-600">
          DataLens turns a CSV file into an automatic analysis: an overview, a profile of every
          column, charts, and insights written in plain English.
        </p>

        <div className="mt-8">
          {isLoading ? (
            <AnalysisLoader status={status} />
          ) : (
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/upload"
                className="rounded-lg bg-accent px-6 py-3 font-medium text-white hover:bg-accent-dark"
              >
                Upload your data
              </Link>
              <button
                type="button"
                onClick={() => run(analyzeSample, SAMPLE_SOURCE)}
                className="rounded-lg border border-stone-300 bg-white px-6 py-3 font-medium text-stone-800 hover:border-accent hover:text-accent-dark"
              >
                Try sample data
              </button>
            </div>
          )}
        </div>
        {error && (
          <div className="mx-auto mt-6 max-w-lg text-left">
            <ErrorMessage message={error} actionLabel="Try again" onAction={() => run(analyzeSample, SAMPLE_SOURCE)} />
          </div>
        )}
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <div key={step.title} className="rounded-xl border border-stone-200 bg-white p-5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-light font-semibold text-accent-dark">
              {index + 1}
            </span>
            <h2 className="mt-3 font-semibold text-stone-900">{step.title}</h2>
            <p className="mt-1 text-sm text-stone-600">{step.text}</p>
          </div>
        ))}
      </section>
    </div>
  )
}
