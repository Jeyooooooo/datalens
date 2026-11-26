/** A single headline number with a label and an optional note underneath. */
export default function StatCard({ label, value, note, style }) {
  return (
    <div className="card card-hover animate-fade-up p-4" style={style}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-ink">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  )
}
