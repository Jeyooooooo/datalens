import { Link, NavLink } from 'react-router'

const links = [
  { to: '/upload', label: 'Upload' },
  { to: '/analysis', label: 'Analysis' },
  { to: '/about', label: 'About' },
]

export default function Header() {
  return (
    // Semi-transparent with a blur, so the graph-paper background shows through.
    <header className="sticky top-0 z-20 border-b border-line bg-surface/75 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <span className="text-lg font-bold tracking-tight text-ink">DataLens</span>
          <span className="label-mono hidden rounded border border-line px-1.5 py-0.5 text-muted sm:inline">
            CSV → insights
          </span>
        </Link>
        <nav className="flex gap-5 text-sm">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `border-b-2 py-1 font-medium transition-colors ${
                  isActive ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
