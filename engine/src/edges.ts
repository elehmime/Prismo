import { GRID_W, GRID_H } from './types.js'
import type { Dir, Entry } from './ray.js'

/**
 * Repérage du plateau :
 *   A-H  bord gauche, de haut en bas
 *   1-10 bord haut, de gauche à droite
 *   11-18 bord droit, de haut en bas
 *   I-R  bord bas, de gauche à droite
 */
export function edgeLabel(x: number, y: number, _dx = 0, _dy = 0): string | null {
  if (x < 0) return String.fromCharCode(65 + y)        // A-H
  if (y < 0) return String(x + 1)                       // 1-10
  if (x >= GRID_W) return String(y + 11)                // 11-18
  if (y >= GRID_H) return String.fromCharCode(73 + x)   // I-R
  return null
}

/** Traduction inverse : étiquette → point et direction d'entrée. */
export function entryFromLabel(label: string): Entry | null {
  const num = Number(label)

  if (Number.isInteger(num)) {
    if (num >= 1 && num <= 10) return { x: num - 1, y: 0, dir: { dx: 0, dy: 1 } }
    if (num >= 11 && num <= 18) return { x: GRID_W - 1, y: num - 11, dir: { dx: -1, dy: 0 } }
    return null
  }

  const code = label.charCodeAt(0)
  if (code >= 65 && code <= 72) return { x: 0, y: code - 65, dir: { dx: 1, dy: 0 } }   // A-H
  if (code >= 73 && code <= 82) return { x: code - 73, y: GRID_H - 1, dir: { dx: 0, dy: -1 } } // I-R
  return null
}

export const ALL_EDGES: string[] = [
  ...Array.from({ length: 8 }, (_, i) => String.fromCharCode(65 + i)),
  ...Array.from({ length: 10 }, (_, i) => String(i + 1)),
  ...Array.from({ length: 8 }, (_, i) => String(i + 11)),
  ...Array.from({ length: 10 }, (_, i) => String.fromCharCode(73 + i))
]