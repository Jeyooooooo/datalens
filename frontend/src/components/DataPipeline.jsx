import { useState } from 'react'
import { stagger } from '../utils/motion'
import SectionHeading from './SectionHeading'

/*
 * The general process DataLens runs on every uploaded CSV, shown as a pipeline:
 * a rail of stages on the left and a "spec sheet" for the selected stage on the right.
 * The rules and thresholds listed here match the backend services.
 */

const STAGES = [
  {
    label: 'Ingest',
    summary: 'Read the file safely and turn it into a table.',
    input: 'your .csv file',
    output: 'raw table',
    icon: (
      <>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5" />
        <path d="M12 18v-6m-3 3 3 3 3-3" />
      </>
    ),
    operations: [
      { name: 'Validate', detail: 'Only .csv files, up to 5 MB.' },
      { name: 'Decode', detail: 'Read the text as UTF-8, falling back to latin-1 for older files.' },
      { name: 'Parse', detail: 'Split rows and columns with pandas.', rule: 'pd.read_csv()' },
      { name: 'Reject clearly', detail: 'Empty files, files with no columns or no rows get a plain error message.' },
    ],
  },
  {
    label: 'Type & transform',
    summary: 'Decide what each column holds, then convert it to that type.',
    input: 'raw table',
    output: 'typed table',
    icon: (
      <>
        <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
        <circle cx="7.5" cy="7.5" r="1.5" />
      </>
    ),
    operations: [
      { name: 'Boolean', detail: 'Exactly two values that form a pair.', rule: 'yes/no · true/false · 0/1' },
      { name: 'Numeric', detail: 'Values that convert to numbers.', rule: '≥ 95% convert' },
      { name: 'Datetime', detail: 'Values that parse as dates.', rule: '≥ 90% parse' },
      { name: 'Categorical', detail: 'Few distinct values, otherwise it’s free text.', rule: '≤ 20 unique or < 5% of rows' },
      { name: 'Coerce', detail: 'Numbers stored as text become numbers. Values that don’t fit become missing.', rule: 'errors="coerce"' },
    ],
  },
  {
    label: 'Profile',
    summary: 'Measure every column and draw its chart.',
    input: 'typed table',
    output: 'overview + column profiles',
    icon: (
      <>
        <path d="M4 20h16" />
        <rect x="6" y="11" width="3" height="6" rx="0.5" />
        <rect x="11" y="6" width="3" height="11" rx="0.5" />
        <rect x="16" y="13" width="3" height="4" rx="0.5" />
      </>
    ),
    operations: [
      { name: 'Data quality', detail: 'Missing cells, duplicate rows, unique values per column.' },
      { name: 'Numbers', detail: 'Mean, median, spread, quartiles and skew, with a histogram.', rule: 'IQR outlier count' },
      { name: 'Categories', detail: 'Top 10 values with counts and percentages, as a bar chart.' },
      { name: 'Dates', detail: 'Date range, and a count per day, week or month as a line chart.' },
    ],
  },
  {
    label: 'Find patterns',
    summary: 'Run statistical rules and write what they find in plain English.',
    input: 'column profiles',
    output: 'ranked insights + flagged rows',
    icon: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m20 20-4.9-4.9" />
        <path d="m7.5 12 2-2.5 2 1.5 2-3" />
      </>
    ),
    operations: [
      { name: 'Distribution', detail: 'Strongly skewed columns and columns with many outliers.', rule: '|skew| > 1 · IQR' },
      { name: 'Relationships', detail: 'Pairs of numbers that move together (correlation, never causation).', rule: '|Pearson r| ≥ 0.7' },
      { name: 'Time', detail: 'The busiest day of the week, and whether values trend up or down.', rule: 'linear regression' },
      { name: 'Anomalies', detail: 'Rows whose combination of values is rare.', rule: 'Isolation Forest' },
      { name: 'Rank', detail: 'Sorted by importance, high to medium to low, at most 15 insights.' },
    ],
  },
  {
    label: 'Suggest cleaning',
    summary: 'Recommend a fix for each problem, with pandas code to run yourself.',
    input: 'detected issues',
    output: 'cleaning steps + code',
    icon: (
      <>
        <path d="m15 4 5 5L9 20H4v-5z" />
        <path d="m12.5 6.5 5 5" />
      </>
    ),
    operations: [
      { name: 'Impute', detail: 'Median for skewed numbers, mean otherwise, “Unknown” for categories.', rule: '.fillna()' },
      { name: 'Deduplicate', detail: 'Remove exact copies of rows.', rule: '.drop_duplicates()' },
      { name: 'Standardize', detail: 'Fix inconsistent capitalization, stray spaces and mixed date formats.', rule: '.str.strip() · pd.to_datetime()' },
      { name: 'Cap outliers', detail: 'Clip extreme values to the typical range, after checking they are errors.', rule: '.clip()' },
      { name: 'Drop', detail: 'Columns that are mostly empty or hold a single value.', rule: '> 50% missing' },
    ],
    note: 'Your file is never changed. Every fix is a suggestion, and you choose what to run.',
  },
]

/** A 24x24 line icon; the stage supplies the paths. */
function StageIcon({ children, className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  )
}

/** The vertical rail of stages, joined by a line that "flows" downwards. */
function StageRail({ active, onSelect }) {
  return (
    <ol className="relative flex flex-col gap-2" role="tablist" aria-label="Pipeline stages" aria-orientation="vertical">
      {/* The connecting line runs behind the node circles. */}
      <span className="flow-line absolute top-6 bottom-6 left-[23px] w-0.5" aria-hidden="true" />
      {STAGES.map((stage, index) => {
        const isActive = index === active
        return (
          <li key={stage.label} className="relative">
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(index)}
              className={`group flex w-full items-center gap-3 rounded-lg p-1 pr-3 text-left transition-colors ${
                isActive ? 'bg-surface shadow-card ring-1 ring-line' : 'hover:bg-surface/60'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-[color,background-color,border-color,scale] duration-300 group-hover:scale-110 ${
                  isActive
                    ? 'border-ink bg-ink text-white ring-4 ring-accent-light'
                    : 'border-line-strong bg-surface text-faint group-hover:border-accent group-hover:text-accent'
                }`}
              >
                <StageIcon className="h-5 w-5">{stage.icon}</StageIcon>
              </span>
              <span className="min-w-0">
                <span className={`label-mono block ${isActive ? 'text-accent-dark' : 'text-faint'}`}>
                  Stage {String(index + 1).padStart(2, '0')}
                </span>
                <span className={`block font-medium ${isActive ? 'text-ink' : 'text-ink-soft'}`}>{stage.label}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/** The "spec sheet" for one stage: input → output, then what it does. */
function StageSheet({ stage, index }) {
  return (
    <div role="tabpanel" className="card animate-fade-in p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="label-mono text-faint">
            Stage {String(index + 1).padStart(2, '0')} / {String(STAGES.length).padStart(2, '0')}
          </p>
          <h3 className="mt-1 text-xl font-bold tracking-tight text-ink">{stage.label}</h3>
          <p className="mt-1 text-muted">{stage.summary}</p>
        </div>
        <StageIcon className="hidden h-10 w-10 shrink-0 text-accent sm:block">{stage.icon}</StageIcon>
      </div>

      {/* Input → output, like the ports on a block in a data-flow diagram */}
      <div className="mt-5 flex animate-fade-up flex-wrap items-center gap-2 font-mono text-xs">
        <span className="rounded border border-line bg-chip px-2 py-1 text-ink-soft">
          <span className="text-faint">in:</span> {stage.input}
        </span>
        <span className="text-accent" aria-hidden="true">──▶</span>
        <span className="rounded border border-accent/40 bg-accent-light px-2 py-1 text-accent-dark">
          <span className="opacity-70">out:</span> {stage.output}
        </span>
      </div>

      {/* The boxes grow to fill each row, so four or five of them never leave a gap. */}
      <ul className="mt-5 flex flex-wrap gap-3">
        {stage.operations.map((op, opIndex) => (
          <li
            key={op.name}
            style={stagger(opIndex + 1, 70)}
            className={`card-hover grow basis-full animate-fade-up rounded-md border border-line-soft bg-canvas/60 p-3 sm:basis-[40%] ${
              stage.operations.length > 4 ? 'xl:basis-[30%]' : ''
            }`}
          >
            <p className="font-medium text-ink">{op.name}</p>
            <p className="mt-0.5 text-sm text-muted">{op.detail}</p>
            {op.rule && <p className="mt-2 font-mono text-xs text-accent-dark">{op.rule}</p>}
          </li>
        ))}
      </ul>

      {stage.note && (
        <p className="mt-4 rounded-md border border-dashed border-line-strong px-3 py-2 text-sm text-muted">{stage.note}</p>
      )}
    </div>
  )
}

export default function DataPipeline() {
  const [active, setActive] = useState(0)

  return (
    <section className="mt-16" aria-labelledby="pipeline-heading">
      <SectionHeading id="pipeline-heading" title="What happens to your data">
        Every file goes through the same five-stage pipeline. Pick a stage to see the rules it runs.
      </SectionHeading>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_1fr] xl:grid-cols-[300px_1fr]">
        <StageRail active={active} onSelect={setActive} />
        <StageSheet key={active} stage={STAGES[active]} index={active} />
      </div>
    </section>
  )
}
