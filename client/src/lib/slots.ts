import { randomPlacement, orientations, STANDARD_SET, type Placement as P } from '@prismo/engine'
import { W, H } from './render.js'

export type Slot = { orientation: number; x: number; y: number }

export const shapeOf = (piece: number, orientation: number) => {
  const opts = orientations(STANDARD_SET[piece]!.shape)
  return opts[orientation] ?? opts[0]!
}

export const extent = (piece: number, orientation: number) => {
  const shape = shapeOf(piece, orientation)
  return {
    w: Math.max(...shape.cells.map(c => c.x)) + 1,
    h: Math.max(...shape.cells.map(c => c.y)) + 1
  }
}

export const clamp = (piece: number, s: Slot, x: number, y: number): Slot => {
  const { w, h } = extent(piece, s.orientation)
  return { ...s, x: Math.min(Math.max(0, x), W - w), y: Math.min(Math.max(0, y), H - h) }
}

export const initialSlots = (): Slot[] => {
  const p = randomPlacement()
  if (!p) return STANDARD_SET.map(() => ({ orientation: 0, x: 0, y: 0 }))
  return p.map((pl, i) => {
    const opts = orientations(STANDARD_SET[i]!.shape)
    const oi = opts.findIndex(
      o => o.id === pl.shape.id && JSON.stringify(o.cells) === JSON.stringify(pl.shape.cells)
    )
    return { orientation: Math.max(0, oi), x: pl.x, y: pl.y }
  })
}

export const resolve = (slots: Slot[]): P[] =>
  slots.map((s, i) => ({
    shape: shapeOf(i, s.orientation),
    color: STANDARD_SET[i]!.color,
    x: s.x,
    y: s.y
  }))

export const rotateSlot = (piece: number, s: Slot): Slot => {
  const n = orientations(STANDARD_SET[piece]!.shape).length
  const next = (s.orientation + 1) % n
  const { w, h } = extent(piece, next)
  return { orientation: next, x: Math.min(s.x, W - w), y: Math.min(s.y, H - h) }
}

export const toWire = (slots: Slot[]) =>
  slots.map((s, i) => ({ piece: i, orientation: s.orientation, x: s.x, y: s.y }))