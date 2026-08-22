import { useState, useEffect, useMemo } from 'react'
import { M, S, BEAM } from '../lib/render.js'

export type Incoming = {
  path: Array<{ x: number; y: number; beam: string }>
  beam: string
  id: number
}

type Props = {
  incoming?: Incoming | null
  /** Durée d'un pas, en millisecondes. */
  step?: number
  /** Longueur de la traîne, en segments. */
  length?: number
}

export function LaserBeam({ incoming, step = 90, length = 2 }: Props) {
  const [head, setHead] = useState(-1)

  useEffect(() => {
    if (!incoming) { setHead(-1); return }
    setHead(0)
    let i = 0
    const timer = setInterval(() => {
      i++
      if (i > incoming.path.length + length) {
        clearInterval(timer)
        setHead(-1)
      } else {
        setHead(i)
      }
    }, step)
    return () => clearInterval(timer)
  }, [incoming?.id])

  /** Trajet en coordonnées SVG, arrêté sur l'arête aux demi-tours. */
  const points = useMemo(() => {
    if (!incoming) return []
    const c = (p: { x: number; y: number }) => ({
      x: M + p.x * S + S / 2,
      y: M + p.y * S + S / 2
    })
    return incoming.path.map((p, i) => {
      const prev = incoming.path[i - 1]
      const next = incoming.path[i + 1]
      const turn = prev && next && prev.x === next.x && prev.y === next.y
      if (!turn || !prev) return { ...c(p), beam: p.beam }
      const a = c(prev)
      const b = c(p)
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, beam: p.beam }
    })
  }, [incoming?.id])

  if (head < 0) return null

  const trail = points.slice(Math.max(0, head - length), head + 1)
  const tip = trail[trail.length - 1]
  if (trail.length < 2 || !tip) return null

  const line = trail.map(p => `${p.x},${p.y}`).join(' ')
  const color = BEAM[tip.beam as keyof typeof BEAM]

  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <polyline points={line} stroke={color} strokeWidth={14} opacity={0.25} />
      <polyline points={line} stroke={color} strokeWidth={5} opacity={0.9} />
    </g>
  )
}