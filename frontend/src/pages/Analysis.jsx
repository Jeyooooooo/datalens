import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import PrintReport from '../components/PrintReport'
import { useDataset } from '../context/DatasetContext'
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
  // While true, the PDF report is rendered and the print dialog opens.
  const [printing, setPrinting] = useState(false)
  const stopPrinting = useCallback(() => setPrinting(false), [])

  // No analysis yet (e.g. a new tab or device): send the user to Upload, and tell
  // the Upload page why, so the redirect doesn't look like a broken link.
  if (!analysis) return <Navigate to="/upload" replace state={{ noAnalysis: true }} />

  const tabs = TABS.filter((tab) => !tab.needsDates || analysis.has_datetime)
  const active = tabs.find((tab) => tab.id === searchParams.get('tab')) ?? tabs[0]
  const openTab = (id) => setSearchParams({ tab: id })

  return (
    <div className="page-width py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">Analysis of</p>
          <h1 className="break-all text-3xl font-bold text-ink sm:text-4xl">{analysis.filename}</h1>
        </div>
        {/* On phones the buttons share the row equally, or stack if they don't fit. */}
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPrinting(true)}
            disabled={printing}
            title="Opens your browser's print dialog: choose “Save as PDF”"
            className="press grow rounded-lg border border-line-strong bg-surface px-3 py-2 text-center text-sm font-medium whitespace-nowrap text-ink-soft transition-colors hover:bg-chip disabled:cursor-wait disabled:opacity-60 sm:px-4"
          >
            {printing ? 'Preparing PDF…' : 'Download PDF report'}
          </button>
          <Link
            to="/upload"
            className="press grow rounded-lg border border-line-strong bg-surface px-3 py-2 text-center text-sm font-medium whitespace-nowrap text-ink-soft transition-colors hover:bg-chip sm:px-4"
          >
            Analyze another file
          </Link>
        </div>
      </div>

      <TabBar tabs={tabs} activeId={active.id} onSelect={openTab} />

      {/* key on the tab: switching tabs replays the fade-in. */}
      <div key={active.id} role="tabpanel" className="animate-fade-in py-6">
        {/* key: re-analyzing gives a new dataset ID, which reloads the tab from scratch. */}
        <active.Component key={analysis.dataset_id} analysis={analysis} openTab={openTab} />
      </div>
      {printing && <PrintReport analysis={analysis} onDone={stopPrinting} />}
    </div>
  )
}

/** The row of tabs. On phones it scrolls sideways, and keeps the open tab in view. */
function TabBar({ tabs, activeId, onSelect }) {
  const listRef = useRef(null)

  useEffect(() => {
    const list = listRef.current
    const tab = list.querySelector('[aria-selected="true"]')
    // Center the open tab. (scrollIntoView would also scroll the page vertically.)
    list.scrollLeft = tab.offsetLeft - list.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2
  }, [activeId])

  return (
    <div ref={listRef} role="tablist" className="mt-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={tab.id === activeId}
          onClick={() => onSelect(tab.id)}
          className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition-colors duration-200 ${
            tab.id === activeId
              ? 'border-accent text-accent-dark'
              : 'border-transparent text-muted hover:text-ink-soft'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
