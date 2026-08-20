import { useState, useCallback, useMemo } from 'react'
import { validate, type WirePlacement } from '@prismo/engine'
import { BOARD_W, BOARD_H, M, S, W, H, cellPoints, FILL, TOP, RIGHT, LEFT, BOTTOM } from '../lib/render.js'
import { useDrag } from '../lib/useDrag.js'
import { initialSlots, resolve, clamp, rotateSlot, toWire, type Slot } from '../lib/slots.js'

type Props = { onSubmit: (w: WirePlacement[]) => void }

export function Placement({ onSubmit }: Props) {
  const [slots, setSlots] = useState<Slot[]>(initialSlots)

  const placements = useMemo(() => resolve(slots), [slots])
  const errors = useMemo(() => validate(placements), [placements])
  const bad = useMemo(() => new Set(errors.map(e => e.piece)), [errors])

  const onMove = useCallback((piece: number, x: number, y: number) => {
    setSlots(prev => prev.map((s, i) => (i === piece ? clamp(i, s, x, y) : s)))
  }, [])

  const { drag, svgRef, start, move, end, moved } = useDrag(onMove)

  const rotate = (piece: number) => {
    setSlots(prev => prev.map((s, i) => (i === piece ? rotateSlot(i, s) : s)))
  }

  const submit = () => { onSubmit(toWire(slots)) }

  return (
    <div className="space-y-4">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
        className="w-full touch-none select-none"
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <rect x={M} y={M} width={W * S} height={H * S} fill="#fff" />

        <g stroke="#cbd5e1" strokeWidth={1}>
          {Array.from({ length: W + 1 }, (_, i) => (
            <line key={`v${i}`} x1={M + i * S} y1={M} x2={M + i * S} y2={M + H * S} />
          ))}
          {Array.from({ length: H + 1 }, (_, i) => (
            <line key={`h${i}`} x1={M} y1={M + i * S} x2={M + W * S} y2={M + i * S} />
          ))}
        </g>

        {placements.map((p, i) => (
          <g
            key={i}
            onPointerDown={start(i, p.x, p.y)}
            onClick={() => { if (!moved.current) rotate(i) }}
            className="cursor-grab"
            opacity={drag?.piece === i ? 0.7 : 1}
          >
            {p.shape.cells.map((sc, j) => (
              <polygon
                key={j}
                points={cellPoints(p.x + sc.x, p.y + sc.y, sc.cell)}
                fill={FILL[p.color]}
                stroke={bad.has(i) ? '#dc2626' : 'none'}
                strokeWidth={bad.has(i) ? 3 : 0}
              />
            ))}
          </g>
        ))}

        <rect x={M} y={M} width={W * S} height={H * S} fill="none" stroke="#0f172a" strokeWidth={2} />

        <g fontSize={16} fill="#475569" textAnchor="middle">
          {TOP.map((l, i) => <text key={l} x={M + i * S + S / 2} y={M - 8}>{l}</text>)}
          {BOTTOM.map((l, i) => <text key={l} x={M + i * S + S / 2} y={M + H * S + 20}>{l}</text>)}
          {LEFT.map((l, i) => <text key={l} x={M - 14} y={M + i * S + S / 2 + 5}>{l}</text>)}
          {RIGHT.map((l, i) => <text key={l} x={M + W * S + 14} y={M + i * S + S / 2 + 5}>{l}</text>)}
        </g>
      </svg>

      <div className="flex gap-2">
        <button
          onClick={() => setSlots(initialSlots())}
          className="flex-1 rounded-lg border px-4 py-3 font-medium"
        >
          Aléatoire
        </button>
        <button
          onClick={submit}
          disabled={errors.length > 0}
          className="flex-1 rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white disabled:opacity-40"
        >
          Valider
        </button>
      </div>

      <p className="text-sm text-slate-500">
        Glisse une pièce pour la déplacer, tape dessus pour la faire tourner.
      </p>

      {errors.length > 0 && (
        <div className="rounded bg-amber-50 p-3 text-sm text-amber-800">
          {errors[0]!.code === 'edge_contact' && 'Deux pièces se touchent par une arête.'}
          {errors[0]!.code === 'overlap' && 'Deux pièces se chevauchent.'}
          {errors[0]!.code === 'out_of_bounds' && 'Une pièce dépasse du plateau.'}
          {errors[0]!.code === 'unreachable' && 'Une pièce est inatteignable.'}
        </div>
      )}
    </div>
  )
}