/** A neutral note, e.g. "this dataset is too small for anomaly detection". Not an error. */
export default function Notice({ children }) {
  return (
    <div className="rounded-lg border border-stone-200 bg-stone-100 px-4 py-3 text-sm text-stone-700">
      {children}
    </div>
  )
}
