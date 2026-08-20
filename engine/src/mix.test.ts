import { describe, it, expect } from 'vitest'
import { mix } from './mix.js'

describe('mix', () => {
  it('teintes de base', () => {
    expect(mix([])).toBe('white')
    expect(mix(['red'])).toBe('red')
    expect(mix(['red', 'yellow'])).toBe('orange')
    expect(mix(['red', 'blue'])).toBe('purple')
    expect(mix(['yellow', 'blue'])).toBe('green')
    expect(mix(['red', 'yellow', 'blue'])).toBe('black')
  })

  it('le blanc éclaircit', () => {
    expect(mix(['red', 'white'])).toBe('pink')
    expect(mix(['yellow', 'white'])).toBe('lemon')
    expect(mix(['blue', 'white'])).toBe('skyBlue')
    expect(mix(['red', 'yellow', 'white'])).toBe('lightOrange')
    expect(mix(['red', 'blue', 'white'])).toBe('lightPurple')
    expect(mix(['yellow', 'blue', 'white'])).toBe('lightGreen')
    expect(mix(['red', 'yellow', 'blue', 'white'])).toBe('gray')
  })

  it('blanc seul reste indiscernable du vide', () => {
    expect(mix(['white'])).toBe('white')
  })

  it('idempotent et indépendant de l ordre', () => {
    expect(mix(['red', 'red', 'blue'])).toBe('purple')
    expect(mix(['blue', 'red'])).toBe(mix(['red', 'blue']))
  })
})