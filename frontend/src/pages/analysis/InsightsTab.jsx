import InsightList from '../../components/InsightList'

export default function InsightsTab({ analysis }) {
  return (
    <div className="max-w-3xl">
      <p className="mb-6 text-sm text-stone-500">
        Findings are generated automatically by simple rules. Correlations show that values
        move together, not that one causes the other.
      </p>
      <InsightList insights={analysis.insights} />
    </div>
  )
}
