import { describe, it, expect } from 'vitest'
import { validate, type Placement } from './placement.js'
import { bigTriangle, rightTriangle, diamond } from './shapes.js'

const codes = (p: Placement[]): string[] => validate(p).map(e => e.code)

describe('bornes', () => {
  it('refuse une pièce qui dépasse à droite', () => {
    const p: Placement[] = [{ shape: diamond, color: 'white', x: 9, y: 0 }]
    expect(codes(p)).toContain('out_of_bounds')
  })

  it('accepte une pièce collée au bord', () => {
    const p: Placement[] = [{ shape: diamond, color: 'white', x: 0, y: 0 }]
    expect(codes(p)).toEqual([])
  })
})

describe('chevauchement', () => {
  it('refuse deux pièces sur les mêmes cellules', () => {
    const p: Placement[] = [
      { shape: diamond, color: 'white', x: 2, y: 2 },
      { shape: diamond, color: 'blue', x: 2, y: 2 }
    ]
    expect(codes(p)).toContain('overlap')
  })
})

describe('contact d arête', () => {
  it('refuse deux faces pleines adjacentes', () => {
    const p: Placement[] = [
      { shape: bigTriangle, color: 'blue', x: 0, y: 0 },
      { shape: rightTriangle, color: 'yellow', x: 1, y: 2 }
    ]
    expect(codes(p)).toContain('edge_contact')
  })

  it('accepte un contact par les coins', () => {
    const p: Placement[] = [
      { shape: diamond, color: 'white', x: 0, y: 0 },
      { shape: diamond, color: 'blue', x: 2, y: 0 }
    ]
    expect(codes(p)).toEqual([])
  })
})

describe('placement valide', () => {
  it('deux pièces espacées ne produisent aucune erreur', () => {
    const p: Placement[] = [
      { shape: diamond, color: 'white', x: 0, y: 0 },
      { shape: rightTriangle, color: 'yellow', x: 6, y: 5 }
    ]
    expect(validate(p)).toEqual([])
  })
})