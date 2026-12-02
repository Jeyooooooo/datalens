import { createElement } from 'react'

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

const LETTER_WIDTH = 6.5 // pixels, roughly, at this font size

/** Shorten text to fit a number of pixels (the chart's title has the full name). */
function fit(text, pixels) {
  const value = String(text ?? '')
  const letters = Math.max(Math.floor(pixels / LETTER_WIDTH), 2)
  return value.length > letters ? `${value.slice(0, letters - 1)}…` : value
}

/**
 * Axis names for Recharts' `label` prop. Recharts passes the axis's position and size
 * (viewBox), so a long column name is shortened to the space there is, at any screen size.
 */
export function xAxisLabel(text) {
  return {
    content: ({ viewBox: { x, y, width, height } }) =>
      createElement(
        'text',
        { x: x + width / 2, y: y + height + 20, textAnchor: 'middle', ...AXIS_LABEL },
        fit(text, width),
      ),
  }
}

export function yAxisLabel(text) {
  return {
    content: ({ viewBox: { x, y, height } }) => {
      const center = [x + 10, y + height / 2]
      return createElement(
        'text',
        {
          x: center[0],
          y: center[1],
          transform: `rotate(-90 ${center.join(' ')})`,
          textAnchor: 'middle',
          dominantBaseline: 'central',
          ...AXIS_LABEL,
        },
        fit(text, height),
      )
    },
  }
}
