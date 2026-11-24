// Shared chart styling, so every chart looks like part of one system.

export const ACCENT = '#2a78d6' // the app's accent color (same as --color-accent)
export const GRID = '#e7e5e4' // hairline gridlines, one step off the surface
export const AXIS_TEXT = '#57534e'
export const SURFACE = '#ffffff'

export const MAX_BAR_SIZE = 24 // thin bars: never fill the whole slot
export const BAR_RADIUS_UP = [4, 4, 0, 0] // rounded data-end, square at the baseline
export const BAR_RADIUS_RIGHT = [0, 4, 4, 0]

export const ANIMATION_MS = 400 // short, so charts feel responsive

// Respect the operating system's "reduce motion" setting: no chart animations.
export const ANIMATE = !window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const TICK = { fill: AXIS_TEXT, fontSize: 12 }
export const AXIS_LABEL = { fill: AXIS_TEXT, fontSize: 12, fontWeight: 500 }
