/**
 * Inline style that delays an item's animation by its position in a list,
 * so a list animates in one item after another ("staggered").
 * Capped so long lists don't keep the last items waiting.
 */
export function stagger(index, stepMs = 60, maxSteps = 10) {
  return { animationDelay: `${Math.min(index, maxSteps) * stepMs}ms` }
}
