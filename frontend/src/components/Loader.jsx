/** A spinner with a status message. */
export default function Loader({ message = 'Loading…', hint }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-12 text-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-accent-light border-t-accent" />
      <p className="font-medium text-stone-800">{message}</p>
      {hint && <p className="max-w-sm text-sm text-stone-500">{hint}</p>}
    </div>
  )
}

/** Loader messages for the two-step analysis (see useRunAnalysis). */
export function AnalysisLoader({ status }) {
  if (status === 'waking') {
    return (
      <Loader
        message="Waking up the server…"
        hint="The free server sleeps when it isn't used. The first request can take up to a minute."
      />
    )
  }
  return <Loader message="Analyzing your data…" />
}
