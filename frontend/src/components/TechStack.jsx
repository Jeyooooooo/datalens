// The tools DataLens is built with, grouped by layer, shown as logo tiles.
// Logos are from Simple Icons (CC0), saved in public/logos/. Tools without a
// Simple Icons logo get a monogram tile instead.

const GROUPS = [
  {
    name: 'Frontend',
    tools: [
      { name: 'React', role: 'User interface', logo: 'react' },
      { name: 'Vite', role: 'Dev server & build', logo: 'vite' },
      { name: 'Tailwind CSS', role: 'Styling', logo: 'tailwindcss' },
      { name: 'React Router', role: 'Page navigation', logo: 'reactrouter' },
      { name: 'Recharts', role: 'Charts', monogram: 'Rc' },
      { name: 'PapaParse', role: 'CSV preview in the browser', monogram: 'Pp' },
      { name: 'react-dropzone', role: 'Drag-and-drop upload', monogram: 'Dz' },
    ],
  },
  {
    name: 'Backend & data',
    tools: [
      { name: 'Python', role: 'Language', logo: 'python' },
      { name: 'FastAPI', role: 'Web API', logo: 'fastapi' },
      { name: 'pandas', role: 'Loading & profiling data', logo: 'pandas' },
      { name: 'NumPy', role: 'Numerical computing', logo: 'numpy' },
      { name: 'SciPy', role: 'Trend statistics', logo: 'scipy' },
      { name: 'scikit-learn', role: 'Anomalies & forecasts', logo: 'scikitlearn' },
      { name: 'pytest', role: 'Automated tests', logo: 'pytest' },
    ],
  },
  {
    name: 'Hosting',
    tools: [
      { name: 'Vercel', role: 'Frontend hosting', logo: 'vercel' },
      { name: 'Render', role: 'Backend hosting', monogram: 'Re' },
    ],
  },
]

export default function TechStack() {
  return (
    <div className="flex flex-col gap-6">
      {GROUPS.map((group) => (
        <div key={group.name}>
          <h3 className="label-mono mb-2 flex items-center gap-2 text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            {group.name}
            <span className="text-faint">· {group.tools.length}</span>
          </h3>
          {/* As many columns as fit, each wide enough that no name gets cut off. */}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(14.5rem,100%),1fr))] gap-2">
            {group.tools.map((tool) => (
              <ToolTile key={tool.name} tool={tool} />
            ))}
          </ul>
        </div>
      ))}
      <p className="text-xs text-faint">
        Logos from Simple Icons. All trademarks belong to their respective owners.
      </p>
    </div>
  )
}

function ToolTile({ tool }) {
  return (
    <li className="card flex items-center gap-3 p-3 transition-colors hover:border-line-strong">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line-soft bg-chip">
        {tool.logo ? (
          // The tool's name is written next to the logo, so the image itself is decorative.
          <img src={`/logos/${tool.logo}.svg`} alt="" className="h-5 w-5" loading="lazy" />
        ) : (
          <span className="font-mono text-sm font-semibold text-ink-soft" aria-hidden="true">
            {tool.monogram}
          </span>
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-ink">{tool.name}</span>
        <span className="block truncate text-xs text-muted">{tool.role}</span>
      </span>
    </li>
  )
}
