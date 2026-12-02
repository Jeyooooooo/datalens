import { Children, useSyncExternalStore } from 'react'

// Screen widths where a layout gets its 2nd and 3rd column (1024px and 1400px).
const BREAKPOINTS = ['(min-width: 64rem)', '(min-width: 87.5rem)'].map((query) => window.matchMedia(query))

function subscribe(onChange) {
  BREAKPOINTS.forEach((media) => media.addEventListener('change', onChange))
  return () => BREAKPOINTS.forEach((media) => media.removeEventListener('change', onChange))
}

const countColumns = () => 1 + BREAKPOINTS.filter((media) => media.matches).length

/**
 * Lays out cards of different heights in separate columns, without the gaps a grid
 * leaves under short cards. Opening something in one card only moves the cards below it.
 * Each card goes to the shortest column so far, which keeps the order roughly left to right.
 *
 * max: the most columns to use. heights: each card's approximate height, in the same order
 * as the children (leave it out when the cards are about equally tall).
 */
export default function CardColumns({ children, max = 2, heights = [] }) {
  const count = Math.min(useSyncExternalStore(subscribe, countColumns), max)
  const columns = Array.from({ length: count }, () => ({ height: 0, cards: [] }))

  Children.toArray(children).forEach((card, index) => {
    const shortest = columns.reduce((best, column) => (column.height < best.height ? column : best))
    shortest.cards.push(card)
    shortest.height += heights[index] ?? 1
  })

  return (
    <div className="flex items-start gap-4">
      {columns.map((column, index) => (
        <div key={index} className="flex min-w-0 flex-1 flex-col gap-4">
          {column.cards}
        </div>
      ))}
    </div>
  )
}
