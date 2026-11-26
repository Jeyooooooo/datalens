// All calls to the DataLens backend live here.

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

const NETWORK_ERROR =
  "Couldn't reach the server. Check your internet connection and try again."

/** Pick a friendly message out of an error response. */
function errorMessage(body, status) {
  // Our API returns {"detail": "message"}. Validation errors (422) return a
  // list instead, which isn't useful to show as-is.
  if (body && typeof body.detail === 'string') return body.detail
  if (status >= 500) return 'Something went wrong on the server. Please try again.'
  return 'The request could not be completed. Please check your input and try again.'
}

/** Send a request and return the JSON body, or throw an Error with a friendly message. */
async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, options)
  } catch {
    throw new Error(NETWORK_ERROR)
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(errorMessage(body, response.status))
    error.status = response.status // lets pages treat "not enough data" (400) differently
    throw error
  }
  return body
}

/** Ping the server. Also wakes it up if the host has put it to sleep. */
export function checkHealth() {
  return request('/api/health')
}

/** Upload a CSV file and get the full analysis back. */
export function analyzeFile(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request('/api/analyze', { method: 'POST', body: formData })
}

/** Run the analysis on a built-in sample dataset (see src/data/samples.js). */
export function analyzeSample(name = 'screentime') {
  return request(`/api/sample?name=${encodeURIComponent(name)}`)
}

/**
 * Get chart data for user-chosen columns.
 * @param {{dataset_id: string, x: string, y?: string|null, agg: string, chart: string, limit?: number}} params
 */
export function explore(params) {
  return postJson('/api/explore', params)
}

/** Find unusual rows in a stored dataset. */
export function detectAnomalies(datasetId) {
  return postJson('/api/anomalies', { dataset_id: datasetId })
}

/**
 * Forecast a numeric column a few periods ahead.
 * @param {{dataset_id: string, value_column: string, date_column?: string, agg?: 'mean'|'sum'}} params
 */
export function forecast(params) {
  return postJson('/api/forecast', params)
}

function postJson(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** Rows `start` to `start + count - 1` (1-based) of a stored dataset, as in the file. */
export function getRows(datasetId, start, count = 10) {
  return postJson('/api/rows', { dataset_id: datasetId, start, count })
}
