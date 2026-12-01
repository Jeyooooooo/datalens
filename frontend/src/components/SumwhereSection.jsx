import { SUMWHERE_URL } from '../data/links'

// The same question asked three ways: what DataLens computes, in Excel and in SQL.
const EXAMPLES = [
  { tool: 'Excel', code: '=AVERAGEIFS(C:C, B:B, "Saturday")' },
  { tool: 'SQL', code: 'SELECT day, AVG(minutes)\nFROM usage\nGROUP BY day;' },
]

/** A short introduction to Sumwhere, the companion site for Excel and SQL queries. */
export default function SumwhereSection() {
  return (
    <section className="mt-20" aria-labelledby="sumwhere-heading">
      <div className="card grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <p className="label-mono text-accent-dark">Keep learning</p>
          <h2 id="sumwhere-heading" className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Learn the Excel and SQL behind it
          </h2>
          <p className="mt-3 max-w-xl text-muted">
            DataLens does the analysis for you. Sumwhere shows you how to do it yourself: a simple guide
            to the Excel formulas and SQL queries used for everyday data work, like averages, counts,
            filters and grouping.
          </p>
          <a
            href={SUMWHERE_URL}
            target="_blank"
            rel="noreferrer"
            className="press group mt-6 inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 font-medium text-white shadow-card transition-colors hover:bg-accent"
          >
            Explore Sumwhere
            <span className="transition-transform group-hover:translate-x-0.5" aria-hidden="true">↗</span>
          </a>
        </div>

        {/* A small preview: the same "average by day" question in Excel and in SQL. */}
        <div className="flex flex-col gap-3" aria-hidden="true">
          <p className="text-sm text-muted">
            <span className="font-medium text-ink-soft">“Which day has the highest average?”</span> in…
          </p>
          {EXAMPLES.map(({ tool, code }) => (
            <div key={tool} className="overflow-hidden rounded-lg border border-line bg-canvas/60">
              <p className="label-mono border-b border-line-soft px-3 py-1.5 text-accent-dark">{tool}</p>
              <pre className="overflow-x-auto px-3 py-2.5 font-mono text-sm text-ink">{code}</pre>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
