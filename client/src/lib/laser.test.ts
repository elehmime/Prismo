import { describe, it, expect } from 'vitest'
import { buildGrid, traceRay, entryFromLabel, resolvePlacements, STANDARD_SET, orientations, validate } from '@prismo/engine'
import { buildLaserPath, coloredSlices, pointAt } from './laser.js'

const c = (x: number, y: number) => ({ x: 40 + x * 40 + 20, y: 40 + y * 40 + 20 })

describe('trajectoire du laser', () => {
  it('traverse le plateau vide du bord A au bord 11… en ligne droite', () => {
    const path = Array.from({ length: 10 }, (_, x) => ({ x, y: 0, beam: 'white' }))
    const l = buildLaserPath(path, 'white', 'A', '11')!
    // fusion des points alignés : entrée et sortie seulement
    expect(l.nodes).toEqual([c(-1, 0), c(10, 0)])
    expect(l.total).toBe(440)
    expect(l.hits).toEqual([])
    expect(pointAt(l, 220).p).toEqual({ x: 240, y: 60 })
  })

  it('rebondit sur la face de la gemme lors d’un demi-tour', () => {
    // gemme pleine rouge dès la première case : retour par le même bord
    const l = buildLaserPath([{ x: 0, y: 0, beam: 'white' }], 'red', 'A', 'A')!
    expect(l.nodes).toEqual([c(-1, 0), { x: 40, y: 60 }, c(-1, 0)])
    expect(l.colors).toEqual(['white', 'red'])
    expect(l.hits).toEqual([1])
  })

  it('change de couleur exactement sur la gemme', () => {
    const path = [
      { x: 0, y: 0, beam: 'white' },
      { x: 1, y: 0, beam: 'white' },
      { x: 1, y: 1, beam: 'blue' },
      { x: 1, y: 2, beam: 'blue' }
    ]
    const l = buildLaserPath(path, 'blue', 'A', null)!
    expect(l.absorbed).toBe(true)
    const parts = coloredSlices(l, 0, l.total)
    expect(parts.map(p => p.color)).toEqual(['white', 'blue'])
    expect(parts[0]!.pts.at(-1)).toEqual(c(1, 0))
  })

  it('suit les trajets réels du moteur sans trou', () => {
    let seed = 7
    const rnd = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n }
    for (let k = 0; k < 40; k++) {
      const wire = STANDARD_SET.map((e, piece) => ({ piece, orientation: rnd(orientations(e.shape).length), x: rnd(10), y: rnd(8) }))
      const placed = resolvePlacements(wire)
      if (!placed || validate(placed).length) continue
      for (const edge of ['A', 'D', '3', '7', '12', '16', 'J', 'P']) {
        const r = traceRay(buildGrid(placed), entryFromLabel(edge)!)
        const l = buildLaserPath(r.path, r.beam, edge, r.exit)!
        expect(l.nodes.length).toBe(l.colors.length + 1)
        expect(l.colors.at(-1)).toBe(r.beam)
        const parts = coloredSlices(l, 0, l.total)
        const len = parts.reduce((s, p) => s + p.pts.slice(1).reduce((a, q, i) => a + Math.hypot(q.x - p.pts[i]!.x, q.y - p.pts[i]!.y), 0), 0)
        expect(len).toBeCloseTo(l.total, 3)
      }
    }
  })
})
