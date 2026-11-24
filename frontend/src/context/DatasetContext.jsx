import { createContext, useContext, useState } from 'react'

// Holds the current analysis result. It's also saved in sessionStorage so a
// page refresh doesn't lose it (it's cleared when the browser tab closes).

const STORAGE_KEY = 'datalens.analysis'
const DatasetContext = createContext(null)

function loadSaved() {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : null
  } catch {
    return null
  }
}

function save(analysis) {
  try {
    if (analysis) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(analysis))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage can be full or disabled; the app still works without it.
  }
}

export function DatasetProvider({ children }) {
  const [analysis, setAnalysisState] = useState(loadSaved)

  function setAnalysis(next) {
    save(next)
    setAnalysisState(next)
  }

  return (
    <DatasetContext.Provider value={{ analysis, setAnalysis }}>
      {children}
    </DatasetContext.Provider>
  )
}

/** Access the current analysis and a setter, from any component. */
// oxlint-disable-next-line react/only-export-components
export function useDataset() {
  const context = useContext(DatasetContext)
  if (!context) throw new Error('useDataset must be used inside <DatasetProvider>')
  return context
}
