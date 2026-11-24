import { useEffect } from 'react'
import { Link } from 'react-router'
import { analyzeSample, checkHealth } from '../api/client'
import ErrorMessage from '../components/ErrorMessage'
import { AnalysisLoader } from '../components/Loader'
import { useRunAnalysis } from '../hooks/useRunAnalysis'

const SAMPLE_SOURCE = { kind: 'sample' }

const steps = [
  { title: 'Upload a CSV', text: 'Drag in any CSV file up to 5 MB. Nothing is stored permanently.' },
  { title: 'Get an instant profile', text: 'Every column’s type, missing values, statistics and a chart.' },
  { title: 'Read the insights', text: 'Trends, outliers, correlations and data quality issues, in plain English.' },
]

const features = ['Column profiles', 'Plain-English insights', 'Trends & forecast', 'Anomaly detection', 'Cleaning code']

export default function Landing() {
  const { run, status, error, isLoading } = useRunAnalysis()

  // Quietly wake the server so it's ready by the time the user uploads.
  useEffect(() => {
    checkHealth().catch(() => {})
  }, [])

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:py-20">
      <section className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="label-mono flex items-center gap-2 text-accent-dark">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            Automatic exploratory data analysis
          </p>
          <h1 className="mt-4 text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Understand your data{' '}
            {/* A highlighter-style underline behind the words */}
            <span className="bg-[linear-gradient(transparent_60%,var(--color-accent-light)_60%)]">
              in seconds
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            DataLens turns a CSV file into an automatic analysis: an overview, a profile of every
            column, charts, and insights written in plain English.
          </p>

          <div className="mt-8">
            {isLoading ? (
              <div className="max-w-md">
                <AnalysisLoader status={status} />
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/upload"
                  className="rounded-lg bg-ink px-6 py-3 text-center font-medium text-white shadow-card transition-colors hover:bg-accent"
                >
                  Upload your data →
                </Link>
                <button
                  type="button"
                  onClick={() => run(analyzeSample, SAMPLE_SOURCE)}
                  className="rounded-lg border border-line-strong bg-surface px-6 py-3 font-medium text-ink-soft shadow-card transition-colors hover:border-accent hover:text-accent-dark"
                >
                  Try sample data
                </button>
              </div>
            )}
          </div>
          {error && (
            <div className="mt-6 max-w-lg">
              <ErrorMessage message={error} actionLabel="Try again" onAction={() => run(analyzeSample, SAMPLE_SOURCE)} />
            </div>
          )}
          <p className="label-mono mt-6 text-faint">No sign-up · Data is deleted after 30 minutes</p>
        </div>

        <ExampleOutput />
      </section>

      <ul className="mt-16 flex flex-wrap gap-2">
        {features.map((feature) => (
          <li key={feature} className="label-mono rounded-full border border-line bg-surface/80 px-3 py-1.5 text-ink-soft">
            {feature}
          </li>
        ))}
      </ul>

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <div key={step.title} className="card p-5">
            <span className="font-mono text-sm font-medium text-accent-dark">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h2 className="mt-2 font-semibold text-ink">{step.title}</h2>
            <p className="mt-1 text-sm text-muted">{step.text}</p>
          </div>
        ))}
      </section>
    </div>
  )
}

// Bar heights (as % of the tallest) from the sample dataset's Usage_Minutes histogram.
const EXAMPLE_BARS = [100, 29, 7, 2, 1, 0.5, 0.5, 0.5, 0.5, 0.5]

/** A static preview of what an analysis looks like, built from the sample dataset. */
function ExampleOutput() {
  return (
    <figure className="card relative p-5" aria-label="Example of an analysis">
      <span className="label-mono absolute -top-2.5 left-4 rounded bg-ink px-2 py-0.5 text-white">
        Example output
      </span>
      <div className="flex items-baseline justify-between gap-3 border-b border-line-soft pb-3">
        <p className="font-mono text-sm font-medium text-ink">screentime_sample.csv</p>
        <p className="font-mono text-xs text-muted">913 rows · 7 cols</p>
      </div>

      <dl className="grid grid-cols-3 gap-3 py-4">
        {[
          ['Missing', '0.39%'],
          ['Duplicates', '3'],
          ['Insights', '13'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-mono text-lg font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="text-xs font-medium text-ink-soft">Distribution of Usage_Minutes</p>
      <div className="mt-2 flex h-20 items-end gap-1 border-b border-line" aria-hidden="true">
        {EXAMPLE_BARS.map((height, index) => (
          <div key={index} className="flex-1 rounded-t-sm bg-accent" style={{ height: `${Math.max(height, 2)}%` }} />
        ))}
      </div>

      <ul className="mt-4 flex flex-col gap-2 text-sm">
        <li className="flex items-start gap-2">
          <span className="label-mono mt-0.5 shrink-0 rounded bg-accent px-1.5 py-0.5 text-white">High</span>
          <span className="text-ink-soft">Usage_Minutes and Times_Opened have a strong positive correlation (r = 0.85).</span>
        </li>
        <li className="flex items-start gap-2">
          <span className="label-mono mt-0.5 shrink-0 rounded bg-accent-light px-1.5 py-0.5 text-accent-dark">Med</span>
          <span className="text-ink-soft">Saturday has the highest average Usage_Minutes, 19% above other days.</span>
        </li>
      </ul>
    </figure>
  )
}
