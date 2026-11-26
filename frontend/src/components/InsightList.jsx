import { stagger } from '../utils/motion'

const CATEGORY_LABELS = {
  data_quality: 'Data quality',
  distribution: 'Distribution',
  categories: 'Categories',
  relationship: 'Relationships',
  trend: 'Time and trends',
}

const IMPORTANCE_STYLES = {
  high: 'bg-accent text-white',
  medium: 'bg-accent-light text-accent-dark',
  low: 'bg-chip text-muted',
}

/**
 * Insights grouped by category. The API already sorts insights by importance,
 * so groups appear in order of their most important insight.
 */
export default function InsightList({ insights, grouped = true }) {
  if (!insights.length) {
    return <p className="text-muted">No notable patterns were found in this dataset.</p>
  }
  if (!grouped) return <Items insights={insights} />

  const groups = []
  for (const insight of insights) {
    let group = groups.find((g) => g.category === insight.category)
    if (!group) {
      group = { category: insight.category, insights: [] }
      groups.push(group)
    }
    group.insights.push(insight)
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <section key={group.category}>
          <h3 className="label-mono mb-2 flex items-center gap-2 text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            {CATEGORY_LABELS[group.category] ?? group.category}
          </h3>
          <Items insights={group.insights} />
        </section>
      ))}
    </div>
  )
}

function Items({ insights }) {
  return (
    <ul className="flex flex-col gap-2">
      {insights.map((insight, index) => (
        <li key={index} className="card card-hover flex animate-fade-up items-start gap-3 p-3" style={stagger(index)}>
          <span className={`label-mono mt-0.5 w-16 shrink-0 rounded px-1.5 py-0.5 text-center ${IMPORTANCE_STYLES[insight.importance]}`}>
            {insight.importance}
          </span>
          <p className="text-sm text-ink-soft">{insight.text}</p>
        </li>
      ))}
    </ul>
  )
}
