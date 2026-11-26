import { Link, Navigate, useSearchParams } from 'react-router'
import { useDataset } from '../context/DatasetContext'
import { baseName, downloadFile, markdownReport } from '../utils/exportReport'
import AnomaliesTab from './analysis/AnomaliesTab'
import CleaningTab from './analysis/CleaningTab'
import ColumnsTab from './analysis/ColumnsTab'
import ExploreTab from './analysis/ExploreTab'
import InsightsTab from './analysis/InsightsTab'
import OverviewTab from './analysis/OverviewTab'
import TrendsTab from './analysis/TrendsTab'

const TABS = [
  { id: 'overview', label: 'Overview', Component: OverviewTab },
  { id: 'columns', label: 'Columns', Component: ColumnsTab },
  { id: 'insights', label: 'Insights', Component: InsightsTab },
  { id: 'trends', label: 'Trends', Component: TrendsTab, needsDates: true },
  { id: 'explore', label: 'Explore', Component: ExploreTab },
  { id: 'anomalies', label: 'Anomalies', Component: AnomaliesTab },
  { id: 'cleaning', label: 'Cleaning', Component: CleaningTab },
]

export default function Analysis() {
  const { analysis } = useDataset()
  // The current tab lives in the URL (?tab=columns) so a refresh keeps it.
  const [searchParams, setSearchParams] = useSearchParams()

  // No analysis yet (e.g. a new tab or device): send the user to Upload, and tell
  // the Upload page why, so the redirect doesn't look like a broken link.
  if (!analysis) return <Navigate to="/upload" replace state={{ noAnalysis: true }} />

  const tabs = TABS.filter((tab) => !tab.needsDates || analysis.has_datetime)
  const active = tabs.find((tab) => tab.id === searchParams.get('tab')) ?? tabs[0]
  const openTab = (id) => setSearchParams({ tab: id })

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">Analysis of</p>
          <h1 className="break-all text-2xl font-bold text-ink">{analysis.filename}</h1>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() =>
              downloadFile(`${baseName(analysis.filename)}_report.md`, markdownReport(analysis), 'text/markdown')
            }
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-chip press"
          >
            Download report
          </button>
          <Link
            to="/upload"
            className="rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-chip press"
          >
            Analyze another file
          </Link>
        </div>
      </div>

      <div role="tablist" className="mt-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === active.id}
            onClick={() => openTab(tab.id)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition-colors duration-200 ${
              tab.id === active.id
                ? 'border-accent text-accent-dark'
                : 'border-transparent text-muted hover:text-ink-soft'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* key on the tab: switching tabs replays the fade-in. */}
      <div key={active.id} role="tabpanel" className="animate-fade-in py-6">
        {/* key: re-analyzing gives a new dataset ID, which reloads the tab from scratch. */}
        <active.Component key={analysis.dataset_id} analysis={analysis} openTab={openTab} />
      </div>
    </div>
  )
}
