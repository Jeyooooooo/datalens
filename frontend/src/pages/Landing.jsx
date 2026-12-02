import { useEffect } from 'react'
import { Link } from 'react-router'
import { analyzeSample, checkHealth } from '../api/client'
import ErrorMessage from '../components/ErrorMessage'
import Faq from '../components/Faq'
import DataPipeline from '../components/DataPipeline'
import { AnalysisLoader } from '../components/Loader'
import ProcessSteps from '../components/ProcessSteps'
import Reveal from '../components/Reveal'
import SectionHeading from '../components/SectionHeading'
import SumwhereSection from '../components/SumwhereSection'
import { DEFAULT_SAMPLE, sampleSource } from '../data/samples'
import { useRunAnalysis } from '../hooks/useRunAnalysis'
import { stagger } from '../utils/motion'

const steps = [
  { title: 'Upload a CSV', text: 'Drag in any CSV file up to 5 MB. Nothing is stored permanently.' },
  { title: 'Get an instant profile', text: 'Every column’s type, missing values, statistics and a chart.' },
  { title: 'Read the insights', text: 'Trends, outliers, correlations and data quality issues, in plain English.' },
]

const features = ['Column profiles', 'Plain-English insights', 'Trends & forecast', 'Anomaly detection', 'Cleaning code']

export default function Landing() {
  const { run, status, error, isLoading } = useRunAnalysis()
  const tryDefaultSample = () => run(() => analyzeSample(DEFAULT_SAMPLE), sampleSource(DEFAULT_SAMPLE))

  // Quietly wake the server so it's ready by the time the user uploads.
  useEffect(() => {
    checkHealth().catch(() => {})
  }, [])

  return (
    <div className="page-width py-10 lg:py-14">
      <section className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.1fr_1fr] xl:gap-20">
        <div>
          <h1 className="animate-fade-up text-5xl font-semibold leading-[1.02] tracking-tight text-ink sm:text-6xl xl:text-8xl">
            Understand your data{' '}
            {/* A highlighter-style underline that sweeps in behind the words */}
            <span className="highlight-sweep">
              in seconds
            </span>
          </h1>
          <p className="mt-6 max-w-2xl animate-fade-up text-lg text-muted xl:text-xl" style={stagger(1, 100)}>
            DataLens turns a CSV file into an automatic analysis: an overview, a profile of every
            column, charts, and insights written in plain English.
          </p>

          <div className="mt-8 animate-fade-up" style={stagger(2, 100)}>
            {isLoading ? (
              <div className="max-w-md">
                <AnalysisLoader status={status} />
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/upload"
                  className="press group rounded-lg bg-ink px-6 py-3 text-center font-medium text-white shadow-card transition-colors hover:bg-accent"
                >
                  Upload your data{' '}
                  <span className="inline-block transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
                </Link>
                <button
                  type="button"
                  onClick={tryDefaultSample}
                  className="press rounded-lg border border-line-strong bg-surface px-6 py-3 font-medium text-ink-soft shadow-card transition-colors hover:border-accent hover:text-accent-dark"
                >
                  Try sample data
                </button>
              </div>
            )}
          </div>
          {error && (
            <div className="mt-6 max-w-lg animate-fade-up">
              <ErrorMessage message={error} actionLabel="Try again" onAction={tryDefaultSample} />
            </div>
          )}
          <p className="label-mono mt-6 animate-fade-in text-faint" style={stagger(4, 100)}>No sign-up · Data is deleted after 30 minutes</p>

          <ul className="mt-6 flex flex-wrap gap-2">
            {features.map((feature) => (
              <li
                key={feature}
                className="label-mono cursor-default rounded-full border border-line bg-surface/80 px-3 py-1.5 text-ink-soft transition-colors hover:border-accent hover:text-accent-dark"
              >
                {feature}
              </li>
            ))}
          </ul>
        </div>

        <ExampleOutput />
      </section>

      <Reveal as="section" className="mt-16" aria-labelledby="steps-heading">
        <SectionHeading id="steps-heading" title="How it works" />
        <div className="mt-4">
          <ProcessSteps steps={steps} />
        </div>
      </Reveal>

      <Reveal>
        <DataPipeline />
      </Reveal>

      <Reveal>
        <SumwhereSection />
      </Reveal>

      <Reveal>
        <Faq />
      </Reveal>
    </div>
  )
}

// Bar heights (as % of the tallest) from the sample dataset's Usage_Minutes histogram.
const EXAMPLE_BARS = [100, 29, 7, 2, 1, 0.5, 0.5, 0.5, 0.5, 0.5]

/** A static preview of what an analysis looks like, built from the sample dataset. */
function ExampleOutput() {
  return (
    <figure className="panel relative animate-fade-up p-5 xl:p-7" style={stagger(2, 100)} aria-label="Example of an analysis">
      <span className="label-mono absolute -top-2.5 left-4 rounded bg-ink px-2 py-0.5 text-white">
        Example output
      </span>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line-soft pb-3">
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
      <div className="mt-2 flex h-24 items-end gap-1 lg:h-36 xl:h-44 border-b border-line" aria-hidden="true">
        {EXAMPLE_BARS.map((height, index) => (
          <div
            key={index}
            className="flex-1 origin-bottom animate-grow rounded-t-sm bg-accent"
            style={{ height: `${Math.max(height, 2)}%`, animationDelay: `${400 + index * 50}ms` }}
          />
        ))}
      </div>

      <ul className="mt-4 flex flex-col gap-2 text-sm">
        <li className="flex animate-fade-up items-start gap-2" style={{ animationDelay: '900ms' }}>
          <span className="label-mono mt-0.5 shrink-0 rounded bg-accent px-1.5 py-0.5 text-white">High</span>
          <span className="text-ink-soft">Usage_Minutes and Times_Opened have a strong positive correlation (r = 0.85).</span>
        </li>
        <li className="flex animate-fade-up items-start gap-2" style={{ animationDelay: '1050ms' }}>
          <span className="label-mono mt-0.5 shrink-0 rounded bg-accent-light px-1.5 py-0.5 text-accent-dark">Med</span>
          <span className="text-ink-soft">Saturday has the highest average Usage_Minutes, 19% above other days.</span>
        </li>
      </ul>
    </figure>
  )
}
