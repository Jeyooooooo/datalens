// Shared chart styling, so every chart looks like part of one system.

// Recharts needs real color values, so these mirror the tokens in index.css.
export const ACCENT = '#b84d27' // --color-accent (terracotta)
export const ACCENT_LIGHT = '#f5e1d3' // --color-accent-light
export const INK = '#1f2a24' // --color-ink
export const GRID = '#ebe3d4' // hairline gridlines, one step off the surface (--color-line-soft)
export const AXIS_TEXT = '#6b6858' // --color-muted
export const CURSOR_FILL = '#efe7d8' // hover highlight behind bars (--color-chip)
export const CURSOR_LINE = '#c7b89e' // hover line on line charts (--color-line-strong)
const MONO = '"IBM Plex Mono", ui-monospace, monospace'
export const SURFACE = '#fbf8f2' // --color-surface

export const MAX_BAR_SIZE = 24 // thin bars: never fill the whole slot
export const BAR_RADIUS_UP = [4, 4, 0, 0] // rounded data-end, square at the baseline
export const BAR_RADIUS_RIGHT = [0, 4, 4, 0]

export const ANIMATION_MS = 400 // short, so charts feel responsive

// Respect the operating system's "reduce motion" setting: no chart animations.
export const ANIMATE = !window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const TICK = { fill: AXIS_TEXT, fontSize: 11, fontFamily: MONO } // numbers in monospace
export const AXIS_LABEL = { fill: AXIS_TEXT, fontSize: 12, fontWeight: 500 }

/**
 * The label along the y-axis: rotated, centered on the axis, and shortened when the
 * chart isn't tall enough for it (the chart's title has the full name).
 * height: the chart's height in pixels; other values (e.g. "100%") skip the shortening.
 */
export function yAxisLabel(text, height) {
  const room = typeof height === 'number' ? Math.floor((height - 60) / 6.5) : Infinity // ~6.5px per letter
  const value = String(text ?? '')
  return {
    value: value.length > room ? `${value.slice(0, Math.max(room - 1, 1))}…` : value,
    angle: -90,
    position: 'insideLeft',
    ...AXIS_LABEL,
    style: { textAnchor: 'middle' },
  }
}
