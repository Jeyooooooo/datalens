import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { statRows } from '../utils/columnStats'
import { baseName } from '../utils/exportReport'
import { formatDate, formatDateShort, formatNumber, formatPct } from '../utils/format'
import BarChartView from './charts/BarChartView'
import LineChartView from './charts/LineChartView'

/*
 * The PDF report, designed as real A4 pages:
 *   Page 1  Summary: key numbers, data quality, headline findings and a feature chart.
 *   Page 2  Charts: the six most relevant column charts, each with its stats and finding.
 *   Then    Details: every insight, a column table and the cleaning steps (flows onto
 *           as many pages as needed).
 *
 * It's rendered off-screen, copied into a hidden iframe and printed; the browser's "Save as PDF"
 * keeps the charts sharp (vector) and the text selectable. No PDF library is needed.
 * See printInFrame() for why it prints from an iframe.
 */

const RENDER_DELAY_MS = 500 // time for the charts to measure their size and draw
const HEADLINE_COUNT = 5
const GRID_CHARTS = 6

const CATEGORY_LABELS = {
  data_quality: 'Data quality',
  distribution: 'Distribution',
  categories: 'Categories',
  relationship: 'Relationships',
  trend: 'Time and trends',
}

const IMPORTANCE_STYLES = {
  high: 'bg-accent text-white',
  medium: 'bg-accent-light text-accent-dark',
  low: 'bg-chip text-muted',
}
const IMPORTANCE_WEIGHT = { high: 3, medium: 2, low: 1 }
const TYPE_ORDER = ['numeric', 'categorical', 'datetime', 'boolean', 'text']

/**
 * Columns that can have a chart, most relevant first: a column scores points for every
 * insight that mentions it (more for important ones). Ties keep the file's column order.
 */
function rankChartColumns(columns, insights) {
  const score = (name) =>
    insights.reduce((total, i) => total + (i.columns.includes(name) ? IMPORTANCE_WEIGHT[i.importance] : 0), 0)
  return columns
    .filter((c) => c.chart?.data.length > 0 && !c.is_id && c.type !== 'text' && !isFlatTimeline(c))
    .map((column, index) => ({ column, index, score: score(column.name) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.column)
}

/**
 * A "rows over time" chart that's basically a flat line (e.g. one row per day) says
 * nothing, so it's left out. Flat = the counts vary by less than 10% of their average.
 * The first and last periods are usually partial (a half week), so they're ignored.
 */
function isFlatTimeline({ chart }) {
  if (chart.kind !== 'line') return false
  const all = chart.data.map((point) => point.value)
  const values = all.length > 4 ? all.slice(1, -1) : all
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const std = Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length)
  return mean === 0 || std / mean < 0.1
}

/** The most important insight that mentions a column, if any (insights are sorted already). */
function topInsightFor(name, insights) {
  return insights.find((i) => i.columns.includes(name))
}

/** Escape text for use inside HTML. */
function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])
}

/**
 * The app's CSS as <style> tags holding the actual rules. In the production build the
 * CSS lives in a file (<link href="/assets/index-….css">); copying the rules instead of
 * the link means the iframe is styled immediately, with nothing left to download.
 * Stylesheets from other sites (Google Fonts) can't be read, so they're linked instead.
 */
function collectStyles() {
  return [...document.styleSheets]
    .map((sheet) => {
      try {
        return `<style>${[...sheet.cssRules].map((rule) => rule.cssText).join('\n')}</style>`
      } catch {
        return sheet.href ? `<link rel="stylesheet" href="${escapeHtml(sheet.href)}">` : ''
      }
    })
    .join('\n')
}

/** Resolve when a <link> stylesheet has loaded (or failed, or after 3 seconds). */
function waitForStylesheet(link) {
  if (link.sheet) return Promise.resolve()
  return new Promise((resolve) => {
    link.addEventListener('load', resolve, { once: true })
    link.addEventListener('error', resolve, { once: true })
    setTimeout(resolve, 3000)
  })
}

/**
 * Copy the finished report into a hidden iframe and print that iframe.
 *
 * Why an iframe: printing the main page means printing everything on it, including
 * elements that browser extensions add. If any of those is wider than the paper, the
 * browser shrinks the whole report to fit. The iframe holds a fresh document with only
 * the report and the app's styles, so nothing else can change its layout. The charts
 * are plain SVG at this point, so copying their markup keeps them exactly as drawn.
 */
async function printInFrame(reportHtml, title) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' })
  document.body.appendChild(frame)

  const doc = frame.contentDocument
  doc.open()
  doc.write(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>` +
      `${collectStyles()}</head><body>${reportHtml}</body></html>`,
  )
  doc.close()

  // Wait for any stylesheet that still has to load (the Google Fonts one), then for the
  // fonts themselves, so the PDF never prints unstyled or with fallback fonts.
  await Promise.all([...doc.querySelectorAll('link[rel="stylesheet"]')].map(waitForStylesheet))
  void doc.body.offsetHeight // lay the page out, so the browser knows which fonts it needs
  await doc.fonts?.ready
  frame.contentWindow.focus()
  frame.contentWindow.print() // waits until the print dialog is closed (Chrome, Edge, Safari)
  return frame
}

/**
 * Renders the report off-screen, prints it, and calls onDone() when the print dialog
 * closes. The PDF's default file name comes from the page title, so it's set meanwhile.
 */
export default function PrintReport({ analysis, onDone }) {
  // Fixed once when the report opens (a lazy initializer runs only on the first render).
  const [generatedOn] = useState(() =>
    new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  )
  const containerRef = useRef(null)

  useEffect(() => {
    const title = `${baseName(analysis.filename)}_DataLens_report`
    const previousTitle = document.title
    document.title = title
    let frame = null
    let cancelled = false

    // Give the charts time to measure their boxes and draw, then print a copy.
    const timer = setTimeout(async () => {
      try {
        frame = await printInFrame(containerRef.current.innerHTML, title)
      } finally {
        if (!cancelled) onDone()
      }
    }, RENDER_DELAY_MS)

    return () => {
      cancelled = true
      clearTimeout(timer)
      frame?.remove()
      document.title = previousTitle
    }
  }, [analysis, onDone])

  return createPortal(
    <div ref={containerRef}>
      <Report analysis={analysis} generatedOn={generatedOn} />
    </div>,
    document.body,
  )
}

function Report({ analysis, generatedOn }) {
  const ranked = rankChartColumns(analysis.columns, analysis.insights)
  const [feature, ...rest] = ranked
  const gridColumns = rest.slice(0, GRID_CHARTS)

  return (
    <div className="print-report" aria-hidden="true">
      <SummaryPage analysis={analysis} generatedOn={generatedOn} feature={feature} />
      {gridColumns.length > 0 && <ChartsPage analysis={analysis} columns={gridColumns} />}
      <DetailsPages analysis={analysis} />
    </div>
  )
}

// --- Page 1: summary -------------------------------------------------------------

function SummaryPage({ analysis, generatedOn, feature }) {
  const { filename, overview, insights } = analysis
  const completeness = Math.max(0, 100 - overview.missing_pct)
  const cleaningCount = analysis.cleaning?.length ?? 0

  return (
    <section className="sheet">
      {/* Title band */}
      <header className="-mx-1 flex items-end justify-between gap-6 rounded-lg bg-ink px-6 py-5 text-white">
        <div className="min-w-0">
          <p className="label-mono text-accent-light">DataLens · Data report</p>
          <h1 className="mt-1 break-all font-display text-[28px] font-semibold leading-tight">{filename}</h1>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-sm">
            {formatNumber(overview.rows)} rows × {formatNumber(overview.columns)} columns
          </p>
          <p className="mt-0.5 text-xs text-white/70">Generated {generatedOn}</p>
        </div>
      </header>

      {/* Key numbers */}
      <div className="mt-5 grid grid-cols-4 gap-3">
        <Kpi label="Rows" value={formatNumber(overview.rows)} />
        <Kpi label="Columns" value={formatNumber(overview.columns)} />
        <Kpi label="Complete cells" value={formatPct(completeness)} note={`${formatNumber(overview.missing_cells)} missing`} />
        <Kpi label="Duplicate rows" value={formatNumber(overview.duplicate_rows)} note={`${cleaningCount} cleaning steps suggested`} />
      </div>

      {/* Data quality and column types, side by side */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Panel title="Completeness">
          <div className="h-3 overflow-hidden rounded-full bg-chip">
            <div className="h-full rounded-full bg-accent" style={{ width: `${completeness}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">
            {formatPct(completeness)} of all cells have a value. {missingColumnsNote(analysis.columns)}
          </p>
        </Panel>
        <Panel title="Column types">
          <TypeBar columnTypes={overview.column_types} total={overview.columns} />
        </Panel>
      </div>

      {/* Headline findings */}
      <h2 className="mt-5 font-display text-lg font-semibold text-ink">Headline findings</h2>
      {insights.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No notable patterns were found in this dataset.</p>
      ) : (
        <ol className="mt-2 grid gap-2">
          {insights.slice(0, HEADLINE_COUNT).map((insight, index) => (
            <li key={index} className="flex items-start gap-3 rounded-md border border-line bg-surface px-3 py-2">
              <span className="font-display text-xl font-semibold leading-none text-accent">{index + 1}</span>
              <p className="flex-1 text-[13px] leading-snug text-ink-soft">{insight.text}</p>
              <span className={`label-mono shrink-0 rounded px-1.5 py-0.5 ${IMPORTANCE_STYLES[insight.importance]}`}>
                {insight.importance}
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* Feature chart: fills whatever space is left on the page */}
      {feature && (
        <div className="mt-4 flex min-h-0 flex-1 flex-col">
          <ChartFigure column={feature} insights={insights} large />
        </div>
      )}

      <PageFooter filename={filename} label="Summary" />
    </section>
  )
}

function missingColumnsNote(columns) {
  const worst = [...columns].sort((a, b) => b.missing_pct - a.missing_pct)[0]
  if (!worst || worst.missing === 0) return 'No column has missing values.'
  return `Most gaps: ${worst.name} (${formatPct(worst.missing_pct)} missing).`
}

/** One stacked bar showing how many columns of each type there are. */
function TypeBar({ columnTypes, total }) {
  const types = TYPE_ORDER.filter((type) => columnTypes[type] > 0)
  // One accent color, in steps of strength, so each type is still told apart by its label.
  const strengths = [100, 70, 45, 28, 15]
  return (
    <>
      <div className="flex h-3 overflow-hidden rounded-full bg-chip">
        {types.map((type, index) => (
          <div
            key={type}
            style={{
              width: `${(columnTypes[type] / total) * 100}%`,
              background: `color-mix(in srgb, var(--color-accent) ${strengths[index]}%, var(--color-surface))`,
            }}
          />
        ))}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {types.map((type, index) => (
          <span key={type} className="flex items-center gap-1">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: `color-mix(in srgb, var(--color-accent) ${strengths[index]}%, var(--color-surface))` }}
            />
            {columnTypes[type]} {type}
          </span>
        ))}
      </p>
    </>
  )
}

// --- Page 2: charts --------------------------------------------------------------

function ChartsPage({ analysis, columns }) {
  return (
    <section className="sheet">
      <PageHeading title="Charts" subtitle="The columns most involved in the findings, with their key statistics." />
      {/* Equal rows that share the whole page. With an odd number of charts, the last
          one spans both columns, so there's never an empty slot. */}
      <div
        className="mt-3 grid min-h-0 flex-1 grid-cols-2 gap-3"
        style={{ gridTemplateRows: `repeat(${Math.ceil(columns.length / 2)}, minmax(0, 1fr))` }}
      >
        {columns.map((column, index) => (
          <div
            key={column.name}
            className={`flex min-h-0 ${columns.length % 2 === 1 && index === columns.length - 1 ? 'col-span-2' : ''}`}
          >
            <ChartFigure column={column} insights={analysis.insights} />
          </div>
        ))}
      </div>
      <PageFooter filename={analysis.filename} label="Charts" />
    </section>
  )
}

/** A chart with its title, key stats and (if any) the top finding about that column. */
function ChartFigure({ column, insights, large = false }) {
  const finding = topInsightFor(column.name, insights)
  const stats = statRows(column).slice(0, large ? 5 : 3)

  return (
    <figure className="flex min-h-0 flex-1 flex-col rounded-lg border border-line bg-surface p-3">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className={`font-semibold text-ink ${large ? 'text-sm' : 'text-xs'}`}>{chartTitle(column)}</span>
        <span className="label-mono shrink-0 text-faint">{column.type}</span>
      </figcaption>
      {/* The chart takes all the height that's left in the box. */}
      {/* (absolute inset-0 gives the chart a definite size to measure) */}
      <div className="relative mt-1 min-h-0 flex-1">
        <div className="absolute inset-0">
          <ColumnChart column={column} />
        </div>
      </div>
      <p className="mt-1 font-mono text-[10px] text-muted">
        {stats.map(([label, value]) => `${label} ${value}`).join(' · ')}
      </p>
      {finding && (
        <p className={`mt-1 border-l-2 border-accent pl-2 leading-snug text-ink-soft ${large ? 'text-xs' : 'line-clamp-2 text-[10px]'}`}>
          {finding.text}
        </p>
      )}
    </figure>
  )
}

function chartTitle({ chart, name, unique }) {
  if (chart.kind === 'histogram') return `Distribution of ${name}`
  if (chart.kind === 'bar') return unique > 10 ? `Top values in ${name}` : `Values in ${name}`
  return `Rows over time (${name})`
}

/** The column's chart, filling its box (height 100%) and without animation. */
function ColumnChart({ column }) {
  const { chart, name } = column
  if (chart.kind === 'histogram') {
    return <BarChartView data={chart.data} xLabel={name} yLabel="Rows" height="100%" animate={false} />
  }
  if (chart.kind === 'bar') {
    return (
      <BarChartView data={chart.data.slice(0, 8)} xLabel={name} yLabel="Rows" orientation="horizontal" height="100%" animate={false} />
    )
  }
  return (
    <LineChartView
      data={chart.data}
      xLabel={name}
      yLabel="Rows"
      formatX={formatDate}
      formatXTick={formatDateShort}
      height="100%"
      animate={false}
    />
  )
}

// --- Pages 3+: details (flows onto as many pages as needed) ----------------------

function DetailsPages({ analysis }) {
  const { columns, insights } = analysis
  const cleaning = analysis.cleaning ?? []
  const groups = Object.entries(CATEGORY_LABELS)
    .map(([category, label]) => ({ label, items: insights.filter((i) => i.category === category) }))
    .filter((group) => group.items.length > 0)

  return (
    <section className="details">
      {/* The empty header and footer rows repeat on every printed page: they're the
          top and bottom page margins (see .page-spacer in index.css). */}
      <table className="w-full">
        <thead>
          <tr>
            <td className="page-spacer" />
          </tr>
        </thead>
        <tfoot>
          <tr>
            <td className="page-spacer" />
          </tr>
        </tfoot>
        <tbody>
          <tr>
            <td className="align-top">
              <PageHeading title="Details" subtitle="Every finding, every column, and how to clean the data." />
              <p className="mt-2 text-[10px] text-faint">
                Findings come from simple statistical rules: correlation does not imply causation. The original
                file was not changed; review cleaning steps before running them.
              </p>

              {groups.length > 0 && (
                <>
                  <h3 className="mt-4 mb-2 text-sm font-semibold text-ink">All findings</h3>
                  {/* Two columns, so short findings don't leave half the page empty. */}
                  <div className="columns-2 gap-5">
                    {groups.map((group) => (
                      <div key={group.label} className="avoid-break mb-3">
                        <p className="label-mono mb-1 text-accent-dark">{group.label}</p>
                        <ul className="flex flex-col gap-1">
                          {group.items.map((insight, index) => (
                            <li key={index} className="flex gap-1.5 text-[11px] leading-snug text-ink-soft">
                              <span className={`label-mono mt-px h-fit shrink-0 rounded px-1 ${IMPORTANCE_STYLES[insight.importance]}`}>
                                {insight.importance[0].toUpperCase()}
                              </span>
                              {insight.text}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <h3 className="avoid-break-after mt-5 mb-2 text-sm font-semibold text-ink">Columns</h3>
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b-2 border-ink text-muted">
                    <th className="py-1 pr-2 font-medium">Column</th>
                    <th className="py-1 pr-2 font-medium">Type</th>
                    <th className="py-1 pr-2 text-right font-medium">Missing</th>
                    <th className="py-1 pr-3 text-right font-medium">Unique</th>
                    <th className="py-1 font-medium">Key statistics</th>
                  </tr>
                </thead>
                <tbody>
                  {columns.map((column) => (
                    <tr key={column.name} className="avoid-break border-b border-line-soft align-top even:bg-surface">
                      <td className="break-all py-0.5 pr-2 font-medium text-ink">{column.name}</td>
                      <td className="py-0.5 pr-2 text-ink-soft">{column.type}</td>
                      <td className="py-0.5 pr-2 text-right font-mono">{formatPct(column.missing_pct)}</td>
                      <td className="py-0.5 pr-3 text-right font-mono">{formatNumber(column.unique)}</td>
                      <td className="py-0.5 text-ink-soft">
                        {statRows(column)
                          .slice(0, 5)
                          .map(([label, value]) => `${label} ${value}`)
                          .join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h3 className="avoid-break-after mt-5 mb-2 text-sm font-semibold text-ink">Cleaning steps</h3>
              {cleaning.length === 0 ? (
                <p className="text-xs text-muted">No cleaning needed.</p>
              ) : (
                <ol className="flex flex-col gap-2">
                  {cleaning.map((item, index) => (
                    <li key={index} className="avoid-break rounded-md border border-line bg-surface p-2 text-[11px] leading-snug">
                      <p>
                        <span className="font-mono font-medium text-accent-dark">{index + 1}.</span>{' '}
                        <span className="font-medium text-ink">{item.issue}</span>{' '}
                        <span className="text-ink-soft">{item.suggestion}</span>
                      </p>
                      <pre className="mt-1 whitespace-pre-wrap rounded bg-chip px-2 py-1 font-mono text-[10px] text-ink wrap-anywhere">
                        {item.code}
                      </pre>
                    </li>
                  ))}
                </ol>
              )}

            </td>
          </tr>
        </tbody>
      </table>
    </section>
  )
}

// --- Shared pieces ---------------------------------------------------------------

function PageHeading({ title, subtitle }) {
  return (
    <header className="flex items-end justify-between gap-4 border-b-2 border-ink pb-2">
      <h2 className="font-display text-2xl font-semibold text-ink">{title}</h2>
      <p className="text-right text-xs text-muted">{subtitle}</p>
    </header>
  )
}

function Kpi({ label, value, note }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2.5">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="font-mono text-2xl font-medium leading-tight text-ink">{value}</p>
      {note && <p className="text-[10px] text-muted">{note}</p>}
    </div>
  )
}

function Panel({ title, children }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2.5">
      <p className="label-mono mb-2 text-muted">{title}</p>
      {children}
    </div>
  )
}

function PageFooter({ filename, label }) {
  return (
    <footer className="mt-3 flex justify-between border-t border-line pt-1.5 text-[10px] text-faint">
      <span>DataLens · {filename}</span>
      <span>{label}</span>
    </footer>
  )
}
