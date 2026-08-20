import type { Cell, Corner, Shape, ShapeCell } from './types.js'

const F: Cell = { kind: 'full' }
const H = (corner: Corner): Cell => ({ kind: 'half', corner })

const at = (x: number, y: number, cell: Cell): ShapeCell => ({ x, y, cell })

/** Grand triangle : base 4, hauteur 2. */
export const bigTriangle: Shape = {
  id: 'bigTriangle',
  cells: [
    at(1, 0, H('SE')), at(2, 0, H('SW')),
    at(0, 1, H('SE')), at(1, 1, F), at(2, 1, F), at(3, 1, H('SW'))
  ]
}

/** Triangle rectangle : cathètes 2×2, angle droit en haut à droite. */
export const rightTriangle: Shape = {
  id: 'rightTriangle',
  cells: [
    at(0, 0, H('NE')), at(1, 0, F),
    at(1, 1, H('NE'))
  ]
}

/** Parallélogramme : base 2, hauteur 1, penché vers la droite. */
export const parallelogram: Shape = {
  id: 'parallelogram',
  cells: [
    at(0, 0, H('SE')), at(1, 0, F), at(2, 0, H('NW'))
  ]
}

/** Losange : diagonales 2×2. */
export const diamond: Shape = {
  id: 'diamond',
  cells: [
    at(0, 0, H('SE')), at(1, 0, H('SW')),
    at(0, 1, H('NE')), at(1, 1, H('NW'))
  ]
}

const CW: Record<Corner, Corner> = { NE: 'SE', SE: 'SW', SW: 'NW', NW: 'NE' }
const FLIP_X: Record<Corner, Corner> = { NE: 'NW', NW: 'NE', SE: 'SW', SW: 'SE' }

const remap = (cell: Cell, map: Record<Corner, Corner>): Cell =>
  cell.kind === 'half' ? { kind: 'half', corner: map[cell.corner] } : cell

const normalize = (cells: ShapeCell[]): ShapeCell[] => {
  const minX = Math.min(...cells.map(c => c.x))
  const minY = Math.min(...cells.map(c => c.y))
  return cells.map(c => ({ ...c, x: c.x - minX, y: c.y - minY }))
}

/** Rotation 90° horaire (repère écran, y vers le bas). */
export const rotate = (shape: Shape): Shape => ({
  id: shape.id,
  cells: normalize(
    shape.cells.map(c => ({ x: -c.y, y: c.x, cell: remap(c.cell, CW) }))
  )
})

export const flip = (shape: Shape): Shape => ({
  id: shape.id,
  cells: normalize(
    shape.cells.map(c => ({ x: -c.x, y: c.y, cell: remap(c.cell, FLIP_X) }))
  )
})