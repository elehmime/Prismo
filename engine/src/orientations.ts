import type { Shape } from './types.js'
import { rotate } from './shapes.js'

const key = (shape: Shape): string =>
  shape.cells
    .map(c => `${c.x},${c.y},${c.cell.kind === 'half' ? c.cell.corner : 'F'}`)
    .sort()
    .join('|')

/** Orientations distinctes obtenues par rotations successives. Pas de retournement. */
export const orientations = (shape: Shape): Shape[] => {
  const out: Shape[] = []
  const seen = new Set<string>()
  let current = shape
  for (let i = 0; i < 4; i++) {
    const k = key(current)
    if (!seen.has(k)) {
      seen.add(k)
      out.push(current)
    }
    current = rotate(current)
  }
  return out
}