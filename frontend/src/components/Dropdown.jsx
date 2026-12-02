import { useEffect, useId, useRef, useState } from 'react'

/**
 * A themed dropdown (replaces the browser's <select>, whose open list can't be styled).
 *
 * options: [{ value, label, hint? }]  where `hint` is a short note shown on the right.
 * Keyboard: arrows / Home / End to move, Enter or Space to choose, Esc to close,
 * and typing a letter jumps to the next option starting with it.
 */
export default function Dropdown({ label, value, options, onChange, disabled = false }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef(null)
  const buttonRef = useRef(null)
  const listRef = useRef(null)

  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value))
  const selected = options[selectedIndex]

  function openList() {
    setActiveIndex(selectedIndex)
    setOpen(true)
  }

  function close({ refocus = true } = {}) {
    setOpen(false)
    if (refocus) buttonRef.current?.focus()
  }

  function choose(index) {
    onChange(options[index].value)
    close()
  }

  // Focus the list when it opens, so the keyboard works right away.
  useEffect(() => {
    if (open) listRef.current?.focus()
  }, [open])

  // Keep the highlighted option visible in long lists.
  useEffect(() => {
    if (open) listRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [open, activeIndex])

  // Close when clicking anywhere outside the dropdown.
  useEffect(() => {
    if (!open) return
    function onPointerDown(event) {
      if (!containerRef.current?.contains(event.target)) close({ refocus: false })
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  function onButtonKeyDown(event) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault()
      openList()
    }
  }

  function onListKeyDown(event) {
    const last = options.length - 1
    const moves = {
      ArrowDown: Math.min(activeIndex + 1, last),
      ArrowUp: Math.max(activeIndex - 1, 0),
      Home: 0,
      End: last,
    }
    if (event.key in moves) {
      event.preventDefault()
      setActiveIndex(moves[event.key])
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      choose(activeIndex)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab') {
      close({ refocus: false })
    } else if (event.key.length === 1) {
      // Type-ahead: jump to the next option whose label starts with this letter.
      const letter = event.key.toLowerCase()
      const order = [...options.keys()].map((i) => (activeIndex + 1 + i) % options.length)
      const match = order.find((i) => options[i].label.toLowerCase().startsWith(letter))
      if (match !== undefined) setActiveIndex(match)
    }
  }

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <span id={`${id}-label`} className="label-mono text-muted">
        {label}
      </span>
      <button
        ref={buttonRef}
        id={`${id}-button`}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-button`}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onButtonKeyDown}
        className={`flex w-full items-center gap-2 rounded-lg border bg-surface px-3 py-2 text-left text-sm shadow-card transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:bg-chip disabled:text-faint disabled:shadow-none ${
          open ? 'border-accent' : 'border-line-strong hover:border-ink-soft'
        }`}
      >
        {/* Hints only appear in the open list, so the chosen value always has room. */}
        <span className="min-w-0 flex-1 truncate font-medium text-ink">{selected?.label}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <ul
          ref={listRef}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          aria-activedescendant={`${id}-option-${activeIndex}`}
          onKeyDown={onListKeyDown}
          // At least as wide as the field, wider if the options need it (up to 20rem).
          className="card absolute top-full z-30 mt-1.5 max-h-80 origin-top animate-pop w-max min-w-full max-w-[min(20rem,calc(100vw-4rem))] overflow-auto p-1 focus:outline-none"
        >
          {options.map((option, index) => {
            const isSelected = index === selectedIndex
            return (
              <li
                key={option.value}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(index)}
                className={`flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm transition-colors duration-100 ${
                  index === activeIndex ? 'bg-accent-light text-ink' : 'text-ink-soft'
                }`}
              >
                <span className={`w-4 shrink-0 text-accent-dark ${isSelected ? '' : 'invisible'}`} aria-hidden="true">
                  ✓
                </span>
                <span className={`min-w-0 flex-1 wrap-anywhere ${isSelected ? 'font-semibold' : ''}`}>{option.label}</span>
                {option.hint && <span className="label-mono shrink-0 text-faint">{option.hint}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
