import { GRID_W, GRID_H } from './types.js'
import type { Cell, Color, Corner, Shape } from './types.js'
import { traceRay, type Grid, type Placed } from './ray.js'
import { entryFromLabel, ALL_EDGES } from './edges.js'
import { bigTriangle, rightTriangle, parallelogram, diamond } from './shapes.js'

export type Placement = { shape: Shape; color: Color; x: number; y: number }

export type ValidationError =
  | { code: 'out_of_bounds'; piece: number }
  | { code: 'overlap'; piece: number; other: number }
  | { code: 'edge_contact'; piece: number; other: number }
  | { code: 'unreachable'; piece: number }

/** Version de base : 1 rouge, 1 jaune, 1 bleue, 2 blanches. */
export const STANDARD_SET: Array<{ shape: Shape; color: Color }> = [
  { shape: bigTriangle, color: 'blue' },
  { shape: bigTriangle, color: 'white' },
  { shape: rightTriangle, color: 'yellow' },
  { shape: parallelogram, color: 'red' },
  { shape: diamond, color: 'white' }
]

type Side = 'N' | 'S' | 'E' | 'W'

const SIDES_OF: Record<Corner, [Side, Side]> = {
  NE: ['N', 'E'], NW: ['N', 'W'], SE: ['S', 'E'], SW: ['S', 'W']
}
const OPPOSITE: Record<Side, Side> = { N: 'S', S: 'N', E: 'W', W: 'E' }
const STEP: Record<Side, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 }, S: { dx: 0, dy: 1 },
  E: { dx: 1, dy: 0 }, W: { dx: -1, dy: 0 }
}

const covered = (cell: Cell): Side[] =>
  cell.kind === 'full' ? ['N', 'S', 'E', 'W'] : [...SIDES_OF[cell.corner]]

const idx = (x: number, y: number): number => y * GRID_W + x
const inside = (x: number, y: number): boolean =>
  x >= 0 && x < GRID_W && y >= 0 && y < GRID_H

export function validate(placements: Placement[]): ValidationError[] {
  const errors: ValidationError[] = []
  const owner = new Array<number | null>(GRID_W * GRID_H).fill(null)
  const cells = new Array<Cell | null>(GRID_W * GRID_H).fill(null)

  placements.forEach((p, i) => {
    for (const sc of p.shape.cells) {
      const x = p.x + sc.x
      const y = p.y + sc.y
      if (!inside(x, y)) {
        errors.push({ code: 'out_of_bounds', piece: i })
        continue
      }
      const prev = owner[idx(x, y)] ?? null
      if (prev !== null) errors.push({ code: 'overlap', piece: i, other: prev })
      owner[idx(x, y)] = i
      cells[idx(x, y)] = sc.cell
    }
  })

  if (errors.length > 0) return errors

  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const me = owner[idx(x, y)] ?? null
      const c = cells[idx(x, y)] ?? null
      if (me === null || !c) continue

      for (const side of covered(c)) {
        const nx = x + STEP[side].dx
        const ny = y + STEP[side].dy
        if (!inside(nx, ny)) continue

        const other = owner[idx(nx, ny)] ?? null
        const oc = cells[idx(nx, ny)] ?? null
        if (other === null || !oc || other <= me) continue

        if (covered(oc).includes(OPPOSITE[side])) {
          errors.push({ code: 'edge_contact', piece: me, other })
        }
      }
    }
  }

  const grid: Grid = Array.from({ length: GRID_H }, (_, y) =>
    Array.from({ length: GRID_W }, (_, x) => {
      const c = cells[idx(x, y)] ?? null
      const o = owner[idx(x, y)] ?? null
      if (!c || o === null) return null
      return { cell: c, color: placements[o]!.color } satisfies Placed
    })
  )

  const seen = new Set<number>()
  for (const label of ALL_EDGES) {
    const e = entryFromLabel(label)
    if (!e) continue
    for (const p of traceRay(grid, e).path) {
      const o = owner[idx(p.x, p.y)] ?? null
      if (o !== null) seen.add(o)
    }
  }
  placements.forEach((_, i) => {
    if (!seen.has(i)) errors.push({ code: 'unreachable', piece: i })
  })

  return errors
}

export const buildGrid = (placements: Placement[]): Grid =>
  Array.from({ length: GRID_H }, (_, y) =>
    Array.from({ length: GRID_W }, (_, x) => {
      for (const p of placements) {
        for (const sc of p.shape.cells) {
          if (p.x + sc.x === x && p.y + sc.y === y) {
            return { cell: sc.cell, color: p.color } satisfies Placed
          }
        }
      }
      return null
    })
  )