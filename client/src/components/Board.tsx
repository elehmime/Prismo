import type { Placement } from '@prismo/engine'
import { BOARD_W, BOARD_H, M, S, W, H, toPolys, TOP, RIGHT, LEFT, BOTTOM } from '../lib/render.js'
import { LaserBeam, type Incoming } from './LaserBeam.js'

type Props = {
  placements?: Placement[]
  className?: string
  incoming?: Incoming | null
}

export function Board({ placements = [], className, incoming }: Props) {
  const polys = toPolys(placements)

  return (
    <svg
      viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
      className={className}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x={M} y={M} width={W * S} height={H * S} fill="#fff" />

      {polys.map(p => (
        <polygon key={p.key} points={p.points} fill={p.fill} />
      ))}

      <LaserBeam incoming={incoming} />

      <g stroke="#cbd5e1" strokeWidth={1}>
        {Array.from({ length: W + 1 }, (_, i) => (
          <line key={`v${i}`} x1={M + i * S} y1={M} x2={M + i * S} y2={M + H * S} />
        ))}
        {Array.from({ length: H + 1 }, (_, i) => (
          <line key={`h${i}`} x1={M} y1={M + i * S} x2={M + W * S} y2={M + i * S} />
        ))}
      </g>

      <rect
        x={M} y={M} width={W * S} height={H * S}
        fill="none" stroke="#0f172a" strokeWidth={2}
      />

      <g fontSize={16} fill="#475569" textAnchor="middle" fontFamily="ui-sans-serif, system-ui">
        {TOP.map((l, i) => (
          <text key={l} x={M + i * S + S / 2} y={M - 8}>{l}</text>
        ))}
        {BOTTOM.map((l, i) => (
          <text key={l} x={M + i * S + S / 2} y={M + H * S + 20}>{l}</text>
        ))}
        {LEFT.map((l, i) => (
          <text key={l} x={M - 14} y={M + i * S + S / 2 + 5}>{l}</text>
        ))}
        {RIGHT.map((l, i) => (
          <text key={l} x={M + W * S + 14} y={M + i * S + S / 2 + 5}>{l}</text>
        ))}
      </g>
    </svg>
  )
}