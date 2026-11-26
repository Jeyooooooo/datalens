import { SAMPLES } from '../data/samples'
import { formatNumber } from '../utils/format'
import { stagger } from '../utils/motion'

/** A grid of the built-in sample datasets. Calls onPick(id) when one is chosen. */
export default function SampleGallery({ onPick }) {
  return (
    <section aria-labelledby="samples-heading">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        <h2 id="samples-heading" className="label-mono text-muted">
          No data handy? Try a sample
        </h2>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </div>

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {SAMPLES.map((sample, index) => (
          <li key={sample.id} className="animate-fade-up" style={stagger(index, 70)}>
            <button
              type="button"
              onClick={() => onPick(sample.id)}
              className="card card-hover press group flex h-full w-full flex-col p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-semibold text-ink">{sample.title}</span>
                <span className="shrink-0 font-mono text-xs text-muted">
                  {formatNumber(sample.rows)} × {sample.columns}
                </span>
              </span>
              <span className="mt-1 text-sm text-muted">{sample.description}</span>
              <span className="mt-3 flex flex-wrap items-center gap-1.5">
                {sample.highlights.map((tag) => (
                  <span key={tag} className="label-mono rounded border border-line bg-chip px-1.5 py-0.5 text-ink-soft">
                    {tag}
                  </span>
                ))}
                <span className="ml-auto text-sm font-medium text-accent-dark">
                  Analyze{' '}
                  <span className="inline-block transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
