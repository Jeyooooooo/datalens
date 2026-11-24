/** A small neutral label for a column type (numeric, categorical, …). */
export default function TypeBadge({ type }) {
  return (
    <span className="rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 text-xs font-medium capitalize text-stone-700">
      {type}
    </span>
  )
}
