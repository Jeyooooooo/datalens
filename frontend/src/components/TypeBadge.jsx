/** A small neutral label for a column type (numeric, categorical, …). */
export default function TypeBadge({ type }) {
  return (
    <span className="label-mono rounded border border-line bg-chip px-1.5 py-0.5 text-ink-soft">
      {type}
    </span>
  )
}
