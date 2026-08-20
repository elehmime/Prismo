import { useState, useCallback, useMemo, useEffect } from 'react'
import { validate, ALL_EDGES, type WirePlacement, type Shot } from '@prismo/engine'
import {
  BOARD_W, BOARD_H, M, S, W, H,
  cellPoints, FILL, BEAM, BEAM_LABEL, edgePos,
  TOP, RIGHT, LEFT, BOTTOM
} from '../lib/render.js'
import { useDrag } from '../lib/useDrag.js'
import { Confirm } from './Confirm.js'
import { resolve, clamp, rotateSlot, toWire, type Slot } from '../lib/slots.js'

type Props = {
    code: string
    shots: Shot[]
    yourTurn: boolean
    onFire: (edge: string) => void
    onGuess: (w: WirePlacement[]) => void
    lastGuess: { ok: boolean; by: 'me' | 'them' } | null
    onResign: () => void
}

/** Rectangle cliquable d'une zone de bord. */
const edgeRect = (label: string) => {
  const n = Number(label)
  if (Number.isInteger(n)) {
    if (n >= 1 && n <= 10) return { x: M + (n - 1) * S, y: 0, w: S, h: M }
    if (n >= 11 && n <= 18) return { x: M + W * S, y: M + (n - 11) * S, w: M, h: S }
    return null
  }
  const c = label.charCodeAt(0)
  if (c >= 65 && c <= 72) return { x: 0, y: M + (c - 65) * S, w: M, h: S }
  if (c >= 73 && c <= 82) return { x: M + (c - 73) * S, y: M + H * S, w: S, h: M }
  return null
}

export function Duel({ code, shots, yourTurn, lastGuess, onFire, onGuess, onResign }: Props) {
  const [mode, setMode] = useState<'notes' | 'fire'>('fire')

  const key = `prismo-notes-${code}`

  const [slots, setSlots] = useState<Slot[]>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw) {
        const parsed = JSON.parse(raw) as Slot[]
        if (Array.isArray(parsed) && parsed.length === 5) return parsed
      }
    } catch { /* données illisibles, on repart de zéro */ }
    return Array.from({ length: 5 }, () => ({ orientation: 0, x: 0, y: 0 }))
  })

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(slots))
  }, [key, slots])

  const [pending, setPending] = useState<string | null>(null)
  const [askResign, setAskResign] = useState(false)
  const placements = useMemo(() => resolve(slots), [slots])
  const errors = useMemo(() => validate(placements), [placements])
  const mine = useMemo(() => shots.filter(s => s.by === 'me'), [shots])

  /** Couleur observée à chaque extrémité de bord, pour l'affichage. */
  const marks = useMemo(() => {
    const m = new Map<string, string>()
    for (const s of mine) {
      m.set(s.entry, s.beam)
      if (s.exit) m.set(s.exit, s.beam)
    }
    return m
  }, [mine])

  const onMove = useCallback((piece: number, x: number, y: number) => {
    setSlots(prev => prev.map((s, i) => (i === piece ? clamp(i, s, x, y) : s)))
  }, [])

  const { drag, svgRef, start, move, end, moved } = useDrag(onMove)

  const rotate = (piece: number) => {
    setSlots(prev => prev.map((s, i) => (i === piece ? rotateSlot(i, s) : s)))
  }

  const fire = () => {
    if (pending) { onFire(pending); setPending(null) }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2 text-sm">
        <button
          onClick={() => setMode('fire')}
          className={`flex-1 rounded-lg px-3 py-2 font-medium ${
            mode === 'fire' ? 'bg-slate-900 text-white' : 'border'
          }`}
        >
          Tirer
        </button>
        <button
          onClick={() => { setMode('notes'); setPending(null) }}
          className={`flex-1 rounded-lg px-3 py-2 font-medium ${
            mode === 'notes' ? 'bg-slate-900 text-white' : 'border'
          }`}
        >
          Notes
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
        className="w-full touch-none select-none"
        onPointerMove={mode === 'notes' ? move : undefined}
        onPointerUp={mode === 'notes' ? end : undefined}
        onPointerCancel={mode === 'notes' ? end : undefined}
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
            onPointerDown={mode === 'notes' ? start(i, p.x, p.y) : undefined}
            onClick={() => { if (mode === 'notes' && !moved.current) rotate(i) }}
            className={mode === 'notes' ? 'cursor-grab' : ''}
            opacity={mode === 'notes' ? (drag?.piece === i ? 0.7 : 0.85) : 0.35}
          >
            {p.shape.cells.map((sc, j) => (
              <polygon
                key={j}
                points={cellPoints(p.x + sc.x, p.y + sc.y, sc.cell)}
                fill={FILL[p.color]}
                stroke="#64748b"
                strokeWidth={1}
                strokeDasharray="3 2"
              />
            ))}
          </g>
        ))}

        <rect x={M} y={M} width={W * S} height={H * S} fill="none" stroke="#0f172a" strokeWidth={2} />

        {ALL_EDGES.map(label => {
          const r = edgeRect(label)
          const pos = edgePos(label)
          if (!r || !pos) return null
          const beam = marks.get(label)
          const active = pending === label
          return (
            <g key={label}>
              <rect
                x={r.x} y={r.y} width={r.w} height={r.h}
                fill={active ? '#0f172a' : 'transparent'}
                rx={4}
                className={mode === 'fire' && yourTurn ? 'cursor-pointer' : ''}
                onClick={() => { if (mode === 'fire' && yourTurn) setPending(label) }}
              />
              {beam && (
                <circle cx={pos.x} cy={pos.y} r={7} fill={BEAM[beam as keyof typeof BEAM]} stroke="#334155" strokeWidth={1} />
              )}
              <text
                x={pos.x} y={pos.y + 5}
                fontSize={14}
                textAnchor="middle"
                fill={active ? '#fff' : beam ? '#0f172a' : '#475569'}
                pointerEvents="none"
              >
                {label}
              </text>
            </g>
          )
        })}
      </svg>

    {lastGuess && !lastGuess.ok && (
        <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          {lastGuess.by === 'me'
            ? 'Annonce incorrecte — tu perds ton tour.'
            : "Ton adversaire s'est trompé, il perd son tour."}
        </div>
      )}

      {mode === 'fire' && (
        <div className="flex gap-2">
          <button
            onClick={fire}
            disabled={!yourTurn || !pending}
            className="flex-1 rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white disabled:opacity-40"
          >
            {pending ? `Tirer en ${pending}` : 'Choisis un point'}
          </button>
        </div>
      )}

      {mode === 'notes' && (
        <div className="space-y-2">
          <button
            onClick={() => onGuess(toWire(slots))}
            disabled={!yourTurn || errors.length > 0}
            className="w-full rounded-lg bg-emerald-700 px-4 py-3 font-semibold text-white disabled:opacity-40"
          >
            Annoncer cette solution
          </button>
          <p className="text-sm text-slate-500">
            Une annonce fausse te coûte ton tour.
          </p>
        </div>
      )}

      <button
        onClick={() => setAskResign(true)}
        className="text-sm text-slate-400 underline"
      >
        Abandonner
      </button>

      <div className="space-y-1">
        <div className="text-xs uppercase text-slate-500">Tirs</div>
        {shots.length === 0 && <div className="text-sm text-slate-400">Aucun tir.</div>}
        {[...shots].reverse().map((s, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span className="w-10 text-slate-400">{s.by === 'me' ? 'toi' : 'lui'}</span>
            <span className="font-mono">{s.entry} → {s.exit ?? '—'}</span>
            <span
              className="inline-block h-4 w-4 rounded-full border border-slate-300"
              style={{ background: BEAM[s.beam] }}
            />
            <span className="text-slate-500">{BEAM_LABEL[s.beam]}</span>
          </div>
        ))}
      </div>
      <Confirm
        open={askResign}
        title="Abandonner la partie ?"
        message="Ton adversaire sera déclaré vainqueur."
        confirmLabel="Abandonner"
        danger
        onConfirm={() => { setAskResign(false); onResign() }}
        onCancel={() => setAskResign(false)}
      />
    </div>
  )
}