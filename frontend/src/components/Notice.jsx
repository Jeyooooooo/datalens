/** A neutral note, e.g. "this dataset is too small for anomaly detection". Not an error. */
export default function Notice({ children }) {
  return (
    <div className="rounded-lg border border-line bg-chip px-4 py-3 text-sm text-ink-soft">
      {children}
    </div>
  )
}
