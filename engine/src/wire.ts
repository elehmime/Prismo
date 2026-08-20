import { orientations } from './orientations.js'
import { STANDARD_SET, type Placement } from './placement.js'

export type WirePlacement = {
  piece: number
  orientation: number
  x: number
  y: number
}

/** Reconstruit la géométrie à partir des seuls index. null si une référence est invalide. */
export function resolvePlacements(wire: WirePlacement[]): Placement[] | null {
  if (!Array.isArray(wire) || wire.length !== STANDARD_SET.length) return null

  const used = new Set<number>()
  const out: Placement[] = []

  for (const w of wire) {
    const entry = STANDARD_SET[w.piece]
    if (!entry || used.has(w.piece)) return null
    used.add(w.piece)

    const shape = orientations(entry.shape)[w.orientation]
    if (!shape) return null
    if (!Number.isInteger(w.x) || !Number.isInteger(w.y)) return null

    out.push({ shape, color: entry.color, x: w.x, y: w.y })
  }
  return out
}