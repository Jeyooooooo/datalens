import { Link } from 'react-router'
import { GITHUB_URL, SUMWHERE_URL } from '../data/links'

/** Site footer: the name, a one-line summary and a few links. */
export default function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-surface/60">
      <div className="page-width flex flex-col gap-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-lg font-semibold text-ink">DataLens</p>
          <p className="text-sm text-muted">Upload a CSV, get the story behind it.</p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="Footer">
          <Link to="/upload" className="py-1.5 text-ink-soft transition-colors hover:text-accent-dark">Upload</Link>
          <Link to="/about" className="py-1.5 text-ink-soft transition-colors hover:text-accent-dark">About</Link>
          <a href={SUMWHERE_URL} target="_blank" rel="noreferrer" className="py-1.5 text-ink-soft transition-colors hover:text-accent-dark">
            SumWhere: Excel &amp; SQL ↗
          </a>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="py-1.5 text-ink-soft transition-colors hover:text-accent-dark">
            GitHub ↗
          </a>
        </nav>
      </div>
      <p className="label-mono border-t border-line-soft py-3 text-center text-faint">
        No sign-up · Data is deleted after 30 minutes
      </p>
    </footer>
  )
}
