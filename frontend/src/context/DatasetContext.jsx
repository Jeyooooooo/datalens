import { createContext, useContext, useState } from 'react'

// Holds the current analysis result. It's also saved in sessionStorage so a
// page refresh doesn't lose it (it's cleared when the browser tab closes).
//
// It also remembers where the analysis came from (`source`), so it can be
// re-run if the server has forgotten the dataset (after a restart or 30 minutes):
//   { kind: 'sample' }              -> re-run the sample analysis
//   { kind: 'file', file: File }    -> re-upload the same file
// The File itself only lives in memory: after a page refresh, only the kind is known.

const STORAGE_KEY = 'datalens.analysis'
const SOURCE_KEY = 'datalens.source'
const DatasetContext = createContext(null)

function loadSaved(key) {
  try {
    const saved = sessionStorage.getItem(key)
    return saved ? JSON.parse(saved) : null
  } catch {
    return null
  }
}

function save(key, value) {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value))
    else sessionStorage.removeItem(key)
  } catch {
    // Storage can be full or disabled; the app still works without it.
  }
}

export function DatasetProvider({ children }) {
  const [analysis, setAnalysisState] = useState(() => loadSaved(STORAGE_KEY))
  const [source, setSourceState] = useState(() => loadSaved(SOURCE_KEY))

  /** Store a new analysis and where it came from. */
  function setAnalysis(next, nextSource = null) {
    save(STORAGE_KEY, next)
    save(SOURCE_KEY, nextSource ? { kind: nextSource.kind } : null) // a File can't be saved
    setAnalysisState(next)
    setSourceState(nextSource)
  }

  return (
    <DatasetContext.Provider value={{ analysis, source, setAnalysis }}>
      {children}
    </DatasetContext.Provider>
  )
}

/** Access the current analysis, its source, and a setter, from any component. */
// oxlint-disable-next-line react/only-export-components
export function useDataset() {
  const context = useContext(DatasetContext)
  if (!context) throw new Error('useDataset must be used inside <DatasetProvider>')
  return context
}
