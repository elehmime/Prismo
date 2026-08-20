import { GRID_W, GRID_H } from './types.js'
import type { Shape } from './types.js'
import { orientations } from './orientations.js'
import { validate, STANDARD_SET, type Placement } from './placement.js'

export type Rng = () => number

const pick = <T>(arr: T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)]!

const extent = (shape: Shape): { w: number; h: number } => ({
  w: Math.max(...shape.cells.map(c => c.x)) + 1,
  h: Math.max(...shape.cells.map(c => c.y)) + 1
})

/**
 * Placement aléatoire valide par essais successifs.
 * Renvoie null si aucune configuration n'est trouvée dans le budget imparti.
 */
export function randomPlacement(rng: Rng = Math.random, attempts = 2000): Placement[] | null {
  for (let a = 0; a < attempts; a++) {
    const placed: Placement[] = []
    let ok = true

    for (const { shape, color } of STANDARD_SET) {
      let done = false
      for (let t = 0; t < 60 && !done; t++) {
        const oriented = pick(orientations(shape), rng)
        const { w, h } = extent(oriented)
        const x = Math.floor(rng() * (GRID_W - w + 1))
        const y = Math.floor(rng() * (GRID_H - h + 1))
        const candidate: Placement = { shape: oriented, color, x, y }
        if (validate([...placed, candidate]).length === 0) {
          placed.push(candidate)
          done = true
        }
      }
      if (!done) { ok = false; break }
    }

    if (ok && validate(placed).length === 0) return placed
  }
  return null
}