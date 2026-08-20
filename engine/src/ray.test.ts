import { describe, it, expect } from 'vitest'
import { GRID_W, GRID_H } from './types.js'
import type { Cell, Color } from './types.js'
import { traceRay, type Grid, type Placed } from './ray.js'
import { entryFromLabel, ALL_EDGES } from './edges.js'

const empty = (): Grid =>
  Array.from({ length: GRID_H }, () => Array.from({ length: GRID_W }, () => null))

const put = (g: Grid, x: number, y: number, cell: Cell, color: Color): Grid => {
  const row = g[y]
  if (row) row[x] = { cell, color } as Placed
  return g
}

const shoot = (g: Grid, label: string) => {
  const e = entryFromLabel(label)
  if (!e) throw new Error(`label invalide: ${label}`)
  return traceRay(g, e)
}

describe('grille vide', () => {
  it('traverse de gauche à droite', () => {
    const r = shoot(empty(), 'A')
    expect(r.exit).toBe('11')
    expect(r.colors).toEqual([])
  })

  it('traverse de haut en bas', () => {
    expect(shoot(empty(), '1').exit).toBe('I')
  })

  it('tout tir ressort du plateau', () => {
    for (const label of ALL_EDGES) {
      expect(shoot(empty(), label).exit).not.toBeNull()
    }
  })
})

describe('face plate', () => {
  it('une cellule pleine renvoie le rayon à son point de départ', () => {
    const g = put(empty(), 3, 0, { kind: 'full' }, 'red')
    const r = shoot(g, '4')
    expect(r.exit).toBe('4')
    expect(r.colors).toEqual(['red'])
  })

  it('un demi-carré frappé sur sa cathète fait demi-tour', () => {
    const g = put(empty(), 5, 2, { kind: 'half', corner: 'SE' }, 'blue')
    expect(shoot(g, '13').exit).toBe('13')
  })
})

describe('déviation', () => {
  it('hypoténuse / dévie un rayon vers le nord', () => {
    const g = put(empty(), 4, 0, { kind: 'half', corner: 'SE' }, 'yellow')
    const r = shoot(g, 'A')
    expect(r.exit).toBe('5')
    expect(r.colors).toEqual(['yellow'])
  })

  it('deux miroirs produisent un coude est → sud → ouest', () => {
    const g = empty()
    put(g, 4, 0, { kind: 'half', corner: 'NE' }, 'yellow')
    put(g, 4, 3, { kind: 'half', corner: 'SE' }, 'blue')
    const r = shoot(g, 'A')
    expect(r.exit).toBe('D')
    expect([...r.colors].sort()).toEqual(['blue', 'yellow'])
  })
})

describe('réversibilité', () => {
  it('un rayon relancé depuis sa sortie revient à son entrée', () => {
    const g = empty()
    put(g, 4, 0, { kind: 'half', corner: 'SE' }, 'yellow')
    put(g, 4, 3, { kind: 'half', corner: 'NE' }, 'blue')
    put(g, 7, 5, { kind: 'half', corner: 'NW' }, 'red')

    for (const label of ALL_EDGES) {
      const out = shoot(g, label).exit
      if (out === null) continue
      expect(shoot(g, out).exit).toBe(label)
    }
  })
})

describe('couleur du faisceau', () => {
  it('deux pièces colorées donnent la teinte mélangée', () => {
    const g = empty()
    put(g, 4, 0, { kind: 'half', corner: 'NE' }, 'yellow')
    put(g, 4, 3, { kind: 'half', corner: 'SE' }, 'blue')
    expect(shoot(g, 'A').beam).toBe('green')
  })

  it('grille vide donne blanc', () => {
    expect(shoot(empty(), 'A').beam).toBe('white')
  })
})