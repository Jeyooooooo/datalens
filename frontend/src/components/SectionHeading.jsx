/** A section title with a thin rule that runs to the edge of the page, and an optional intro. */
export default function SectionHeading({ id, title, children }) {
  return (
    <div>
      <div className="flex items-center gap-4">
        <h2 id={id} className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {title}
        </h2>
        <span className="h-px flex-1 bg-line-strong" aria-hidden="true" />
      </div>
      {children && <p className="mt-2 max-w-3xl text-muted">{children}</p>}
    </div>
  )
}
