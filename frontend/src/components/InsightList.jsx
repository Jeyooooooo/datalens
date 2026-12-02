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
 * wide: an ungrouped list uses two columns on large screens.
 */
export default function InsightList({ insights, grouped = true, wide = false }) {
  if (!insights.length) {
    return <p className="text-muted">No notable patterns were found in this dataset.</p>
  }
  if (!grouped) return <Items insights={insights} wide={wide} />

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
    // Two text columns on large screens; a group is never split between them.
    <div className="gap-8 lg:columns-2">
      {groups.map((group) => (
        <section key={group.category} className="break-inside-avoid pb-6">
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

function Items({ insights, wide = false }) {
  return (
    <ul className={`grid grid-cols-1 gap-2 ${wide ? 'lg:grid-cols-2 lg:gap-x-4' : ''}`}>
      {insights.map((insight, index) => (
        <li key={index} className="card card-hover flex animate-fade-up items-start gap-3 p-3" style={stagger(index)}>
          <span className={`label-mono mt-0.5 w-16 shrink-0 rounded px-1.5 py-0.5 text-center ${IMPORTANCE_STYLES[insight.importance]}`}>
            {insight.importance}
          </span>
          <p className="min-w-0 text-sm text-ink-soft">{insight.text}</p>
        </li>
      ))}
    </ul>
  )
}
