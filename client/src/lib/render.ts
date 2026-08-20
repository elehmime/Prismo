import type { Cell, Color, Placement } from '@prismo/engine'

export const S = 40        // côté d'une cellule, en unités SVG
export const M = 28        // marge pour les étiquettes
export const W = 10
export const H = 8

export const BOARD_W = 2 * M + W * S
export const BOARD_H = 2 * M + H * S

export const FILL: Record<Color, string> = {
  red: '#dc2626',
  blue: '#2563eb',
  yellow: '#eab308',
  white: '#cbe0f4'
}

/** Sommets d'une cellule dans le repère SVG. */
const corners = (x: number, y: number) => ({
  NW: [M + x * S, M + y * S],
  NE: [M + (x + 1) * S, M + y * S],
  SE: [M + (x + 1) * S, M + (y + 1) * S],
  SW: [M + x * S, M + (y + 1) * S]
})

/**
 * Polygone d'une cellule. Un demi-carré est le triangle formé par son angle
 * droit et les deux sommets adjacents — l'hypoténuse ferme la figure.
 */
export function cellPoints(x: number, y: number, cell: Cell): string {
  const c = corners(x, y)
  const pts =
    cell.kind === 'full'
      ? [c.NW, c.NE, c.SE, c.SW]
      : cell.corner === 'NE' ? [c.NE, c.NW, c.SE]
      : cell.corner === 'NW' ? [c.NW, c.NE, c.SW]
      : cell.corner === 'SE' ? [c.SE, c.SW, c.NE]
      : [c.SW, c.NW, c.SE]
  return pts.map(p => p.join(',')).join(' ')
}

export type Poly = { points: string; fill: string; key: string }

/** Aplatit des placements en polygones prêts à rendre. */
export function toPolys(placements: Placement[]): Poly[] {
  return placements.flatMap((p, i) =>
    p.shape.cells.map((sc, j) => ({
      points: cellPoints(p.x + sc.x, p.y + sc.y, sc.cell),
      fill: FILL[p.color],
      key: `${i}-${j}`
    }))
  )
}

export const TOP = Array.from({ length: W }, (_, i) => String(i + 1))
export const RIGHT = Array.from({ length: H }, (_, i) => String(i + 11))
export const LEFT = Array.from({ length: H }, (_, i) => String.fromCharCode(65 + i))
export const BOTTOM = Array.from({ length: W }, (_, i) => String.fromCharCode(73 + i))