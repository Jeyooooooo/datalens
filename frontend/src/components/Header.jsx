import { Link, NavLink } from 'react-router'

/* Small inline line icons (24x24, stroke = currentColor), so no icon library is needed. */
function UploadIcon() {
  return (
    <>
      <path d="M12 15V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </>
  )
}

function AnalysisIcon() {
  return (
    <>
      <path d="M4 20h16" />
      <rect x="6" y="11" width="3" height="6" rx="0.5" />
      <rect x="11" y="6" width="3" height="11" rx="0.5" />
      <rect x="16" y="13" width="3" height="4" rx="0.5" />
    </>
  )
}

function AboutIcon() {
  return (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </>
  )
}

const links = [
  { to: '/upload', label: 'Upload', Icon: UploadIcon },
  { to: '/analysis', label: 'Analysis', Icon: AnalysisIcon },
  { to: '/about', label: 'About', Icon: AboutIcon },
]

export default function Header() {
  return (
    // Semi-transparent with a blur, so the graph-paper background shows through.
    <header className="sticky top-0 z-20 border-b border-ink bg-surface/75 backdrop-blur-md">
      <div className="page-width flex items-center justify-between gap-3 py-2.5">
        <Link to="/" className="flex items-center gap-1.5 min-[22.5rem]:gap-2.5">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <span className="font-display text-lg font-semibold min-[22.5rem]:text-xl tracking-tight text-ink">DataLens</span>
        </Link>

        {/* Segmented "pill" nav: the active page gets a raised white tab with an accent icon.
            On phones each label sits under its icon, so everything fits beside the logo. */}
        <nav className="flex shrink-0 items-center rounded-lg border border-line bg-chip/80 p-1 sm:gap-1">
          {links.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `group flex flex-col items-center gap-0.5 rounded-md px-1.5 py-1 text-[11px] min-[22.5rem]:px-2 leading-4 font-medium transition-all sm:flex-row sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-sm ${
                  isActive
                    ? 'bg-surface text-ink shadow-card ring-1 ring-line animate-pop'
                    : 'text-muted hover:bg-surface/60 hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 shrink-0 transition-[color,translate] duration-200 group-hover:-translate-y-0.5 ${
                      isActive ? 'text-accent' : 'text-faint group-hover:text-accent'
                    }`}
                  >
                    <Icon />
                  </svg>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
