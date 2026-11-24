/** A friendly error box, with an optional action button (e.g. "Try again"). */
export default function ErrorMessage({ message, actionLabel, onAction }) {
  if (!message) return null
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <p>
        <span className="font-semibold">Something went wrong. </span>
        {message}
      </p>
      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 font-medium text-red-900 underline hover:no-underline"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
