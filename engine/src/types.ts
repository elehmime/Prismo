export const GRID_W = 10
export const GRID_H = 8

/** Coin de la cellule où se trouve l'angle droit du demi-carré. */
export type Corner = 'NE' | 'NW' | 'SE' | 'SW'

export type Cell =
  | { kind: 'full' }
  | { kind: 'half'; corner: Corner }

export type ShapeCell = { x: number; y: number; cell: Cell }

export type Shape = { id: string; cells: ShapeCell[] }

export type Color = 'red' | 'blue' | 'yellow' | 'white'

export type Piece = { shape: Shape; color: Color }