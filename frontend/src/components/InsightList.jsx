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
  low: 'bg-stone-100 text-stone-600',
}

/**
 * Insights grouped by category. The API already sorts insights by importance,
 * so groups appear in order of their most important insight.
 */
export default function InsightList({ insights, grouped = true }) {
  if (!insights.length) {
    return <p className="text-stone-500">No notable patterns were found in this dataset.</p>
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
          <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">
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
        <li key={index} className="flex items-start gap-3 rounded-lg border border-stone-200 bg-white p-3">
          <span className={`mt-0.5 shrink-0 rounded px-2 py-0.5 text-xs font-medium capitalize ${IMPORTANCE_STYLES[insight.importance]}`}>
            {insight.importance}
          </span>
          <p className="text-sm text-stone-800">{insight.text}</p>
        </li>
      ))}
    </ul>
  )
}
