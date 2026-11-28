import { entryFromLabel } from '@prismo/engine'
import { M, S } from './render.js'

export type Pt = { x: number; y: number }

export type LaserPath = {
  /** Sommets de la trajectoire, en coordonnées SVG (du bord d'entrée au bord de sortie). */
  nodes: Pt[]
  /** Couleur (clé de BEAM) de chaque segment : `colors[i]` va de `nodes[i]` à `nodes[i + 1]`. */
  colors: string[]
  /** Distance cumulée jusqu'à chaque sommet. */
  cum: number[]
  total: number
  /** Index des sommets où le rayon rebondit ou change de couleur (étincelles). */
  hits: number[]
  /** Le rayon ne ressort pas (absorbé / boucle). */
  absorbed: boolean
}

type Cell = { x: number; y: number; beam: string }

const center = (x: number, y: number): Pt => ({ x: M + x * S + S / 2, y: M + y * S + S / 2 })
const same = (a: Pt, b: Pt) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01

/** Centre de la case virtuelle juste à l'extérieur du plateau, en face d'un bord. */
const outside = (label: string | null | undefined): Pt | null => {
  const e = label ? entryFromLabel(label) : null
  return e ? center(e.x - e.dir.dx, e.y - e.dir.dy) : null
}

/**
 * Construit la trajectoire dessinée d'un tir.
 * - `path[i].beam` est la couleur AVANT la gemme de la case i : la couleur du
 *   segment qui quitte la case i est donc celle de la case suivante (ou la couleur finale).
 * - Aux demi-tours, le rebond se fait sur la face de la gemme, pas en son centre.
 */
export function buildLaserPath(
  path: Cell[],
  beam: string,
  entry?: string,
  exit?: string | null
): LaserPath | null {
  if (!path.length) return null

  const raw: Pt[] = path.map(p => center(p.x, p.y))
  const colors: string[] = path.map((_, i) => path[i + 1]?.beam ?? beam)

  const start = outside(entry)
  if (start) {
    raw.unshift(start)
    colors.unshift(path[0]!.beam)
  }
  const end = outside(exit)
  if (end) raw.push(end)
  else colors.pop()

  // Demi-tour : le sommet est ramené sur la face commune avec la case précédente.
  const nodes = raw.map((p, i) => {
    const prev = raw[i - 1]
    const next = raw[i + 1]
    if (prev && next && same(prev, next)) return { x: (prev.x + p.x) / 2, y: (prev.y + p.y) / 2 }
    return p
  })

  // Fusion des sommets alignés de même couleur : moins de points, tracé plus net.
  const n: Pt[] = [nodes[0]!]
  const c: string[] = []
  for (let i = 1; i < nodes.length; i++) {
    const a = n[n.length - 1]!
    const b = nodes[i]!
    const next = nodes[i + 1]
    const color = colors[i - 1] ?? beam
    const straight = next
      && color === colors[i]
      && Math.abs((b.x - a.x) * (next.y - b.y) - (b.y - a.y) * (next.x - b.x)) < 0.01
      && (b.x - a.x) * (next.x - b.x) + (b.y - a.y) * (next.y - b.y) > 0
    if (straight) continue
    n.push(b)
    c.push(color)
  }

  const cum = [0]
  for (let i = 1; i < n.length; i++) {
    cum.push(cum[i - 1]! + Math.hypot(n[i]!.x - n[i - 1]!.x, n[i]!.y - n[i - 1]!.y))
  }

  const hits: number[] = []
  for (let i = 1; i < n.length - 1; i++) hits.push(i)
  if (!end) hits.push(n.length - 1)

  return { nodes: n, colors: c, cum, total: cum[cum.length - 1]!, hits, absorbed: !end }
}

/** Point situé à la distance `d` le long de la trajectoire, et index de son segment. */
export function pointAt(l: LaserPath, d: number): { p: Pt; seg: number } {
  const dist = Math.max(0, Math.min(l.total, d))
  let i = 0
  while (i < l.cum.length - 2 && l.cum[i + 1]! < dist) i++
  const a = l.nodes[i]!
  const b = l.nodes[i + 1] ?? a
  const len = l.cum[i + 1]! - l.cum[i]! || 1
  const t = (dist - l.cum[i]!) / len
  return { p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, seg: i }
}

/** Morceau de trajectoire entre deux distances, sommets intermédiaires compris. */
export function slice(l: LaserPath, d0: number, d1: number): Pt[] {
  if (d1 <= d0) return []
  const pts = [pointAt(l, d0).p]
  for (let i = 1; i < l.nodes.length - 1; i++) {
    if (l.cum[i]! > d0 && l.cum[i]! < d1) pts.push(l.nodes[i]!)
  }
  pts.push(pointAt(l, d1).p)
  return pts
}

/**
 * Découpe un tronçon par couleur. Chaque morceau garde sa couleur exacte, si bien
 * que le rayon change de teinte pile sur la gemme traversée.
 */
export function coloredSlices(l: LaserPath, d0: number, d1: number): Array<{ pts: Pt[]; color: string }> {
  const out: Array<{ pts: Pt[]; color: string }> = []
  let from = Math.max(0, d0)
  const to = Math.min(l.total, d1)
  while (from < to) {
    const { seg } = pointAt(l, from + 0.001)
    let stop = to
    for (let i = seg + 1; i < l.cum.length; i++) {
      if (l.colors[i] !== l.colors[seg]) { stop = Math.min(to, l.cum[i]!); break }
    }
    out.push({ pts: slice(l, from, stop), color: l.colors[seg]! })
    if (stop <= from) break
    from = stop
  }
  return out
}
