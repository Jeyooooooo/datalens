import TechStack from '../components/TechStack'
import { GITHUB_URL } from '../data/links'

const limitations = [
  'CSV files only, up to 5 MB.',
  'Uploaded data is kept in memory for 30 minutes and never saved to disk or a database.',
  'Column types are detected automatically and can occasionally be wrong (for example, ID numbers treated as numeric).',
  'Insights come from simple statistical rules. Correlation does not mean causation.',
  'Forecasts follow a straight-line trend and ignore seasonal patterns: treat them as rough estimates.',
  'The free server sleeps when idle, so the first request may take up to a minute.',
]

export default function About() {
  return (
    // Two columns on wide screens: the text on the left, the tech stack on the right.
    <div className="page-width grid grid-cols-1 items-start gap-x-16 gap-y-8 py-10 lg:grid-cols-[1fr_1.3fr]">
      <div className="flex flex-col gap-8">
        <section>
          <h1 className="text-3xl font-bold text-ink sm:text-4xl">About DataLens</h1>
          <p className="mt-3 text-ink-soft">
            DataLens is a portfolio project that automates the first step of data analysis. Upload
            a CSV file and it detects each column’s type, profiles missing values and
            distributions, draws a chart for every column, and writes short insights in plain
            English: trends, outliers, strong correlations, and data quality issues. It also flags
            unusual rows with an Isolation Forest, forecasts trends, and suggests cleaning steps
            with ready-to-run pandas code.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold text-ink">Limitations</h2>
          <ul className="list-disc space-y-1 pl-5 text-ink-soft">
            {limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          className="self-start rounded-lg bg-ink px-5 py-2.5 font-medium text-white hover:bg-accent"
        >
          View the code on GitHub
        </a>
      </div>

      <section>
        <h2 className="mb-4 text-xl font-semibold text-ink">Tech stack</h2>
        <TechStack />
      </section>
    </div>
  )
}
