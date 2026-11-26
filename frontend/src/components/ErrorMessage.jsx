/** A friendly error box, with an optional action button (e.g. "Try again"). */
export default function ErrorMessage({ message, actionLabel, onAction }) {
  if (!message) return null
  return (
    <div role="alert" className="rounded-lg border border-danger-line bg-danger-bg px-4 py-3 text-sm text-danger-ink">
      <p>
        <span className="font-semibold">Something went wrong. </span>
        {message}
      </p>
      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 font-medium text-danger-ink underline hover:no-underline"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
