import { useEffect, useState } from 'react'

const STEP_MS = 2200 // how long the marker rests at each checkpoint
const MOVE_MS = 700 // how long it takes to travel to the next one

// Checkpoints sit above the middle of each of the three cards: at 1/6, 3/6 and
// 5/6 of the width. The track runs between the first and the last.
const TRACK_START = 100 / 6 // %
const TRACK_LENGTH = 200 / 3 // %

const REDUCED_MOTION =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The "how it works" steps as an animated process: a marker travels along a
 * line above the cards, stopping at each card's checkpoint and highlighting it.
 * Hovering or focusing a card moves the marker there and pauses the animation.
 */
export default function ProcessSteps({ steps }) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || REDUCED_MOTION) return
    const timer = setInterval(() => setActive((step) => (step + 1) % steps.length), STEP_MS)
    return () => clearInterval(timer)
  }, [paused, steps.length])

  // With reduced motion, show every step as reached and skip the animation.
  const current = REDUCED_MOTION ? steps.length - 1 : active
  const progress = current / (steps.length - 1) // 0 at the first checkpoint, 1 at the last
  const transition = REDUCED_MOTION ? 'none' : `all ${MOVE_MS}ms cubic-bezier(0.65, 0, 0.35, 1)`

  function focusStep(index) {
    setActive(index)
    setPaused(true)
  }

  return (
    <div onMouseLeave={() => setPaused(false)}>
      {/* The track (desktop only; on phones the cards stack vertically). */}
      <div className="relative mb-3 hidden h-10 sm:block" aria-hidden="true">
        <div
          className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-line"
          style={{ left: `${TRACK_START}%`, width: `${TRACK_LENGTH}%` }}
        />
        <div
          className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-accent"
          style={{ left: `${TRACK_START}%`, width: `${progress * TRACK_LENGTH}%`, transition }}
        />
        {steps.map((step, index) => (
          <span
            key={step.title}
            className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-colors duration-300 ${
              index <= current ? 'border-accent bg-accent' : 'border-line-strong bg-surface'
            }`}
            style={{ left: `${TRACK_START + (index / (steps.length - 1)) * TRACK_LENGTH}%` }}
          />
        ))}
        {/* The moving marker */}
        <span
          className="absolute top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink font-mono text-xs font-medium text-white shadow-card ring-4 ring-accent-light"
          style={{ left: `${TRACK_START + progress * TRACK_LENGTH}%`, transition }}
        >
          {String(current + 1).padStart(2, '0')}
        </span>
      </div>

      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map((step, index) => {
          const isActive = index === current
          const isDone = index < current
          return (
            <li
              key={step.title}
              tabIndex={0}
              onMouseEnter={() => focusStep(index)}
              onFocus={() => focusStep(index)}
              onBlur={() => setPaused(false)}
              aria-current={isActive ? 'step' : undefined}
              className={`card cursor-default p-5 outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-accent ${
                isActive ? '-translate-y-1 border-accent' : ''
              }`}
            >
              <span
                className={`font-mono text-sm font-medium transition-colors duration-300 ${
                  isActive || isDone ? 'text-accent-dark' : 'text-faint'
                }`}
              >
                {String(index + 1).padStart(2, '0')}
                {isDone && <span className="ml-2" aria-label="done">✓</span>}
              </span>
              <h2 className="mt-2 font-semibold text-ink">{step.title}</h2>
              <p className="mt-1 text-sm text-muted">{step.text}</p>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
