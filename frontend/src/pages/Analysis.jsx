import { Link, Navigate, useSearchParams } from 'react-router'
import { useDataset } from '../context/DatasetContext'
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
]

export default function Analysis() {
  const { analysis } = useDataset()
  // The current tab lives in the URL (?tab=columns) so a refresh keeps it.
  const [searchParams, setSearchParams] = useSearchParams()

  if (!analysis) return <Navigate to="/upload" replace />

  const tabs = TABS.filter((tab) => !tab.needsDates || analysis.has_datetime)
  const active = tabs.find((tab) => tab.id === searchParams.get('tab')) ?? tabs[0]
  const openTab = (id) => setSearchParams({ tab: id })

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-stone-500">Analysis of</p>
          <h1 className="break-all text-2xl font-bold text-stone-900">{analysis.filename}</h1>
        </div>
        <Link
          to="/upload"
          className="self-start rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 sm:self-auto"
        >
          Analyze another file
        </Link>
      </div>

      <div role="tablist" className="mt-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-stone-200">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === active.id}
            onClick={() => openTab(tab.id)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium ${
              tab.id === active.id
                ? 'border-accent text-accent-dark'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="py-6">
        <active.Component analysis={analysis} openTab={openTab} />
      </div>
    </div>
  )
}
