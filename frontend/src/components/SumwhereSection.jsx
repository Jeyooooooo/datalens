import { SUMWHERE_URL } from '../data/links'

// One question, answered in both languages (column B holds the day, column C the minutes).
const EXAMPLES = [
  { tool: 'Excel', code: '=AVERAGEIFS(C:C, B:B, "Saturday")' },
  { tool: 'SQL', code: "SELECT AVG(minutes)\nFROM usage\nWHERE day = 'Saturday';" },
]

/** A short introduction to SumWhere, the companion site for Excel and SQL queries. */
export default function SumwhereSection() {
  return (
    <section className="mt-16" aria-labelledby="sumwhere-heading">
      <div className="panel grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-2 lg:items-center xl:gap-16">
        <div>
          <p className="label-mono text-accent-dark">Keep learning</p>
          <h2 id="sumwhere-heading" className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Learn the Excel and SQL behind it
          </h2>
          <p className="mt-3 max-w-xl text-muted">
            DataLens does the analysis for you. SumWhere shows you how to do it yourself: a simple guide
            to the Excel formulas and SQL queries used for everyday data work, like averages, counts,
            filters and grouping.
          </p>
          <a
            href={SUMWHERE_URL}
            target="_blank"
            rel="noreferrer"
            className="press group mt-6 inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 font-medium text-white shadow-card transition-colors hover:bg-accent"
          >
            Explore SumWhere
            <span className="transition-transform group-hover:translate-x-0.5" aria-hidden="true">↗</span>
          </a>
        </div>

        {/* A small preview: the same question in Excel and in SQL. */}
        <div className="flex flex-col gap-3" aria-hidden="true">
          <p className="text-sm text-muted">
            <span className="font-medium text-ink-soft">“What’s the average on Saturdays?”</span> in…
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
