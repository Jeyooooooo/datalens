const GITHUB_URL = 'https://github.com/Jeyooooooo/datalens'

const stack = [
  ['Frontend', 'React (Vite), Tailwind CSS, React Router, Recharts, react-dropzone, PapaParse'],
  ['Backend', 'Python, FastAPI, pandas, NumPy, SciPy, scikit-learn'],
  ['Hosting', 'Vercel (frontend) and Azure App Service (backend)'],
]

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
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10">
      <section>
        <h1 className="text-2xl font-bold text-stone-900">About DataLens</h1>
        <p className="mt-3 text-stone-700">
          DataLens is a portfolio project that automates the first step of data analysis. Upload
          a CSV file and it detects each column’s type, profiles missing values and
          distributions, draws a chart for every column, and writes short insights in plain
          English: trends, outliers, strong correlations, and data quality issues. It also flags
          unusual rows with an Isolation Forest, forecasts trends, and suggests cleaning steps
          with ready-to-run pandas code.
        </p>
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-stone-900">Tech stack</h2>
        <dl className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
          {stack.map(([label, value]) => (
            <div key={label} className="grid gap-1 px-4 py-3 sm:grid-cols-4">
              <dt className="text-sm font-medium text-stone-500">{label}</dt>
              <dd className="text-sm text-stone-800 sm:col-span-3">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-stone-900">Limitations</h2>
        <ul className="list-disc space-y-1 pl-5 text-stone-700">
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <a
        href={GITHUB_URL}
        target="_blank"
        rel="noreferrer"
        className="self-start rounded-lg bg-accent px-5 py-2.5 font-medium text-white hover:bg-accent-dark"
      >
        View the code on GitHub
      </a>
    </div>
  )
}
