// Shared chart styling, so every chart looks like part of one system.

export const ACCENT = '#0f8a73' // the app's accent color (same as --color-accent in index.css)
export const GRID = '#e6ebef' // hairline gridlines, one step off the surface (--color-line-soft)
export const AXIS_TEXT = '#5b6b7a' // --color-muted
const MONO = '"IBM Plex Mono", ui-monospace, monospace'
export const SURFACE = '#ffffff'

export const MAX_BAR_SIZE = 24 // thin bars: never fill the whole slot
export const BAR_RADIUS_UP = [4, 4, 0, 0] // rounded data-end, square at the baseline
export const BAR_RADIUS_RIGHT = [0, 4, 4, 0]

export const ANIMATION_MS = 400 // short, so charts feel responsive

// Respect the operating system's "reduce motion" setting: no chart animations.
export const ANIMATE = !window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const TICK = { fill: AXIS_TEXT, fontSize: 11, fontFamily: MONO } // numbers in monospace
export const AXIS_LABEL = { fill: AXIS_TEXT, fontSize: 12, fontWeight: 500 }
