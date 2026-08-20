import { describe, it, expect } from 'vitest'
import { randomPlacement } from './random.js'
import { validate } from './placement.js'
import { buildGrid } from './placement.js'
import { traceRay } from './ray.js'
import { entryFromLabel, ALL_EDGES } from './edges.js'

/** PRNG déterministe : un échec doit être reproductible. */
const mulberry = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

describe('randomPlacement', () => {
  it('produit 200 configurations toutes valides', () => {
    for (let s = 0; s < 200; s++) {
      const p = randomPlacement(mulberry(s))
      expect(p).not.toBeNull()
      expect(validate(p!)).toEqual([])
    }
  })

  it('la réversibilité tient sur des configurations réelles', () => {
    for (let s = 0; s < 50; s++) {
      const grid = buildGrid(randomPlacement(mulberry(s))!)
      for (const label of ALL_EDGES) {
        const out = traceRay(grid, entryFromLabel(label)!)
        if (out.exit === null) continue
        expect(traceRay(grid, entryFromLabel(out.exit)!).exit).toBe(label)
      }
    }
  })

  it('aucun rayon ne boucle indéfiniment', () => {
    for (let s = 0; s < 50; s++) {
      const grid = buildGrid(randomPlacement(mulberry(s))!)
      for (const label of ALL_EDGES) {
        expect(traceRay(grid, entryFromLabel(label)!).exit).not.toBeNull()
      }
    }
  })
})