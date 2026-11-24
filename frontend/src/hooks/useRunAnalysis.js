import { useState } from 'react'
import { useNavigate } from 'react-router'
import { checkHealth } from '../api/client'
import { useDataset } from '../context/DatasetContext'

/**
 * Runs an analysis request with the two-step loading state:
 * "Waking up the server…" (the free host may be asleep), then "Analyzing your data…".
 * On success, saves the result (and its source, so it can be re-run) and opens
 * the Analysis page.
 *
 * status is one of: 'idle' | 'waking' | 'analyzing' | 'error'
 */
export function useRunAnalysis() {
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const { setAnalysis } = useDataset()
  const navigate = useNavigate()

  async function run(requestAnalysis, source = null) {
    setError(null)
    setStatus('waking')
    try {
      // If this fails, the real request below fails too and shows its message.
      await checkHealth().catch(() => {})
      setStatus('analyzing')
      const result = await requestAnalysis()
      setAnalysis(result, source)
      navigate('/analysis')
    } catch (err) {
      setError(err.message)
      setStatus('error')
    }
  }

  const isLoading = status === 'waking' || status === 'analyzing'
  return { run, status, error, isLoading }
}
