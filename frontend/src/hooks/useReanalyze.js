import { useState } from 'react'
import { analyzeFile, analyzeSample } from '../api/client'
import { useDataset } from '../context/DatasetContext'

/**
 * Re-run the current analysis when the server no longer has the dataset.
 * Works for the sample data, and for an uploaded file while this browser tab
 * still holds it (it's lost on page refresh).
 */
export function useReanalyze() {
  const { analysis, source, setAnalysis } = useDataset()
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)

  const canReanalyze = source?.kind === 'sample' || Boolean(source?.file)

  async function reanalyze() {
    setRunning(true)
    setError(null)
    try {
      const result = source.kind === 'sample' ? await analyzeSample(source.name) : await analyzeFile(source.file)
      // A new analysis gets a new dataset ID; the open tab reloads with it.
      setAnalysis(result, source)
    } catch (err) {
      setError(err.message)
      setRunning(false)
    }
  }

  return { canReanalyze, reanalyze, running, error, isSample: source?.kind === 'sample', filename: analysis?.filename }
}
