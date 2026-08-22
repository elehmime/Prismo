import type { Cell, Color, Corner } from './types.js'
import { GRID_W, GRID_H } from './types.js'
import { edgeLabel } from './edges.js'
import { mix, type Beam } from './mix.js'

export type Placed = { cell: Cell; color: Color }
export type Grid = (Placed | null)[][]

export type Dir = { dx: number; dy: number }
export type Entry = { x: number; y: number; dir: Dir }

export type RayResult = {
  exit: string | null
  beam: Beam
  colors: Color[]
  path: Array<{ x: number; y: number; beam: Beam }>
}

/** Faces plates d'un demi-carré : les deux côtés adjacents à l'angle droit. */
const FLAT: Record<Corner, Dir[]> = {
  NE: [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }],
  NW: [{ dx: 0, dy: -1 }, { dx: -1, dy: 0 }],
  SE: [{ dx: 0, dy: 1 }, { dx: 1, dy: 0 }],
  SW: [{ dx: 0, dy: 1 }, { dx: -1, dy: 0 }]
}

const isSlash = (corner: Corner): boolean => corner === 'SE' || corner === 'NW'

export function traceRay(grid: Grid, entry: Entry, maxSteps = 500): RayResult {
  let { x, y } = entry
  let { dx, dy } = entry.dir
  const colors = new Set<Color>()
  const path: Array<{ x: number; y: number; beam: Beam }> = []

  for (let step = 0; step < maxSteps; step++) {
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) {
      return { exit: edgeLabel(x, y, dx, dy), beam: mix(colors), colors: [...colors], path }
    }

    const here = grid[y]?.[x] ?? null
      path.push({ x, y, beam: mix(colors) })

    if (here) {
      colors.add(here.color)
      const c = here.cell

      if (c.kind === 'full') {
        dx = -dx; dy = -dy
      } else {
        // Le rayon entre par le côté opposé à sa direction de marche.
        const entered: Dir = { dx: -dx, dy: -dy }
        const hitsFlat = FLAT[c.corner].some(f => f.dx === entered.dx && f.dy === entered.dy)
        if (hitsFlat) {
          dx = -dx; dy = -dy
        } else if (isSlash(c.corner)) {
          const [ndx, ndy] = [-dy, -dx]; dx = ndx; dy = ndy
        } else {
          const [ndx, ndy] = [dy, dx]; dx = ndx; dy = ndy
        }
      }
    }

    x += dx; y += dy
  }

  return { exit: null, beam: mix(colors), colors: [...colors], path }
}