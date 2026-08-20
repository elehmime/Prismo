import type { Color } from './types.js'

export type Beam =
  | 'white' | 'red' | 'yellow' | 'blue'
  | 'orange' | 'purple' | 'green' | 'black'
  | 'pink' | 'lemon' | 'skyBlue'
  | 'lightOrange' | 'lightPurple' | 'lightGreen' | 'gray'

const R = 1, Y = 2, B = 4

/** Teinte de base selon les pigments rencontrés (masque R|Y|B). */
const HUE: Record<number, Beam> = {
  0: 'white',
  [R]: 'red',
  [Y]: 'yellow',
  [B]: 'blue',
  [R | Y]: 'orange',
  [R | B]: 'purple',
  [Y | B]: 'green',
  [R | Y | B]: 'black'
}

/** Le blanc éclaircit la teinte obtenue. */
const LIGHT: Record<Beam, Beam> = {
  white: 'white',
  red: 'pink',
  yellow: 'lemon',
  blue: 'skyBlue',
  orange: 'lightOrange',
  purple: 'lightPurple',
  green: 'lightGreen',
  black: 'gray'
} as Record<Beam, Beam>

export function mix(colors: Iterable<Color>): Beam {
  let mask = 0
  let lightened = false

  for (const c of colors) {
    if (c === 'red') mask |= R
    else if (c === 'yellow') mask |= Y
    else if (c === 'blue') mask |= B
    else lightened = true
  }

  const hue = HUE[mask] ?? 'white'
  return lightened ? LIGHT[hue] : hue
}