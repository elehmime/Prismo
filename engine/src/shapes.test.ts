import { describe, it, expect } from 'vitest'
import { bigTriangle, rightTriangle, parallelogram, diamond, rotate } from './shapes.js'
import { orientations } from './orientations.js'

const key = (s: { cells: Array<{ x: number; y: number; cell: { kind: string; corner?: string } }> }) =>
  s.cells.map(c => `${c.x},${c.y},${c.cell.corner ?? 'F'}`).sort().join('|')

describe('rotate', () => {
  it('4 rotations redonnent la forme initiale', () => {
    for (const shape of [bigTriangle, rightTriangle, parallelogram, diamond]) {
      expect(key(rotate(rotate(rotate(rotate(shape)))))).toBe(key(shape))
    }
  })

  it('conserve le nombre de cellules', () => {
    for (const shape of [bigTriangle, rightTriangle, parallelogram, diamond]) {
      expect(rotate(shape).cells.length).toBe(shape.cells.length)
    }
  })

  it('produit des coordonnées normalisées', () => {
    for (const shape of [bigTriangle, rightTriangle, parallelogram, diamond]) {
      const r = rotate(shape)
      expect(Math.min(...r.cells.map(c => c.x))).toBe(0)
      expect(Math.min(...r.cells.map(c => c.y))).toBe(0)
    }
  })
})

describe('orientations', () => {
  it('compte les orientations distinctes par pièce', () => {
    expect(orientations(bigTriangle)).toHaveLength(4)
    expect(orientations(rightTriangle)).toHaveLength(4)
    expect(orientations(parallelogram)).toHaveLength(2)
    expect(orientations(diamond)).toHaveLength(1)
  })
})