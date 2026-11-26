// The built-in sample datasets. `id` must match a name in the backend's SAMPLES
// (backend/app/routers/analyze.py). All of them are synthetic.

export const DEFAULT_SAMPLE = 'screentime'

export const SAMPLES = [
  {
    id: 'screentime',
    title: 'Screen time',
    description: 'Daily app usage across devices: minutes, opens and notifications.',
    rows: 913,
    columns: 7,
    highlights: ['Weekend peaks', 'Correlations'],
  },
  {
    id: 'sales',
    title: 'Online store sales',
    description: 'A year of orders by region and category, with revenue, discounts and ratings.',
    rows: 1179,
    columns: 11,
    highlights: ['Upward trend', 'Messy text'],
  },
  {
    id: 'weather',
    title: 'Tropical weather',
    description: 'Two years of daily temperature, humidity, rainfall and wind, including typhoon days.',
    rows: 731,
    columns: 7,
    highlights: ['Extreme outliers', 'Sensor gaps'],
  },
  {
    id: 'students',
    title: 'Student performance',
    description: 'Study hours, attendance, sleep and exam scores for 600 students. No dates.',
    rows: 603,
    columns: 9,
    highlights: ['Score correlation', 'Duplicates'],
  },
]

/** Where an analysis came from, for DatasetContext (so it can be re-run later). */
export function sampleSource(id) {
  return { kind: 'sample', name: id }
}
