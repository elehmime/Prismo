import { useRef, useState, useCallback } from 'react'
import { M, S, W, H } from './render.js'

export type DragState = { piece: number; dx: number; dy: number } | null

/** Convertit un événement pointeur en coordonnées de grille. */
const toCell = (svg: SVGSVGElement, clientX: number, clientY: number, lift: number) => {
  const r = svg.getBoundingClientRect()
  const scale = (2 * M + W * S) / r.width
  const x = (clientX - r.left) * scale
  const y = (clientY - r.top) * scale - lift
  return { cx: Math.floor((x - M) / S), cy: Math.floor((y - M) / S) }
}

export function useDrag(onMove: (piece: number, x: number, y: number) => void) {
  const [drag, setDrag] = useState<DragState>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const origin = useRef({ ox: 0, oy: 0 })
  const moved = useRef(false)
  const last = useRef({ x: -1, y: -1 })

  const start = useCallback(
    (piece: number, px: number, py: number) => (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      const svg = svgRef.current
      if (!svg) return
      const lift = e.pointerType === 'touch' ? 60 : 0
      const { cx, cy } = toCell(svg, e.clientX, e.clientY, lift)
      origin.current = { ox: cx - px, oy: cy - py }
      last.current = { x: px, y: py }
      moved.current = false
      setDrag({ piece, dx: 0, dy: 0 })
    },
    []
  )

  const move = useCallback(
    (e: React.PointerEvent) => {
      if (!drag) return
      const svg = svgRef.current
      if (!svg) return
      const lift = e.pointerType === 'touch' ? 60 : 0
      const { cx, cy } = toCell(svg, e.clientX, e.clientY, lift)
      const nx = cx - origin.current.ox
      const ny = cy - origin.current.oy
      if (nx !== last.current.x || ny !== last.current.y) {
        last.current = { x: nx, y: ny }
        moved.current = true
        onMove(drag.piece, nx, ny)
      }
    },
    [drag, onMove]
  )

  const end = useCallback(() => setDrag(null), [])

  return { drag, svgRef, start, move, end, moved }
}