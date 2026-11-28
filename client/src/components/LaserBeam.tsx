import { useEffect, useId, useMemo, useState } from 'react'
import { BEAM, M, S, W, H } from '../lib/render.js'
import { buildLaserPath, coloredSlices, pointAt, type Pt } from '../lib/laser.js'

export type Incoming = {
  path: Array<{ x: number; y: number; beam: string }>
  beam: string
  entry?: string
  exit?: string | null
  id: number
}

type Props = {
  incoming?: Incoming | null
  /** Vitesse de la tête du rayon, en unités SVG par seconde (une case = 40). */
  speed?: number
  /** Longueur de la traîne lumineuse, en unités SVG. */
  trail?: number
}

/** Durée maximale du trajet : les très longs rebonds accélèrent un peu. */
const MAX_TRAVEL_MS = 3800
/** Fondu de la trace laissée par le rayon, une fois sorti. */
const FADE_MS = 900
/** Durée de vie d'une étincelle sur un rebond. */
const SPARK_MS = 420
/** Nombre de tranches de la traîne (dégradé de transparence). */
const SLICES = 14

const color = (beam: string) => BEAM[beam as keyof typeof BEAM] ?? BEAM.white
const pts = (p: Pt[]) => p.map(q => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')
const easeOut = (t: number) => 1 - (1 - t) ** 3

/** Teintes claires : il leur faut un contour plus marqué pour rester visibles sur fond blanc. */
const LIGHT = new Set(['white', 'lemon', 'pink', 'skyBlue', 'lightOrange', 'lightPurple', 'lightGreen', 'yellow'])
const edge = (beam: string) => (LIGHT.has(beam) ? 0.22 : 0.06)
/** Voile sombre posé sur le plateau pendant le tir, pour faire ressortir la lumière. */
const VEIL = 0.2

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function LaserBeam({ incoming, speed = 340, trail = 100 }: Props) {
  const uid = useId().replace(/:/g, '')
  const laser = useMemo(
    () => incoming ? buildLaserPath(incoming.path, incoming.beam, incoming.entry, incoming.exit) : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [incoming?.id]
  )
  const [t, setT] = useState<number | null>(null)

  const v = laser ? Math.max(speed, laser.total / MAX_TRAVEL_MS * 1000) / 1000 : 0 // unités / ms
  const travel = laser ? (laser.total + trail) / v : 0
  const still = useMemo(reducedMotion, [])

  useEffect(() => {
    if (!laser) { setT(null); return }
    const end = (still ? 0 : travel) + FADE_MS + (still ? 600 : 0)
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const el = now - t0
      if (el >= end) { setT(null); return }
      setT(el)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [laser, travel, still])

  if (!laser || t === null) return null

  const glow = `laser-glow-${uid}`
  const soft = `laser-soft-${uid}`

  // Accessibilité : sans animation, on montre directement la trajectoire complète.
  if (still) {
    const a = t < 600 ? 1 : 1 - (t - 600) / FADE_MS
    return (
      <g opacity={a} fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
        {coloredSlices(laser, 0, laser.total).map((s, i) => (
          <polyline key={i} points={pts(s.pts)} stroke={color(s.color)} strokeWidth={4} />
        ))}
      </g>
    )
  }

  const head = Math.min(laser.total, v * t)
  const tail = Math.max(0, v * t - trail)
  const done = Math.max(0, (t - travel) / FADE_MS)
  const traceAlpha = 1 - easeOut(Math.min(1, done))
  const tip = pointAt(laser, head)
  const tipColor = color(laser.colors[tip.seg] ?? incoming!.beam)
  const flying = v * t < laser.total + trail * 0.5
  const veil = VEIL * Math.min(1, t / 180) * traceAlpha

  // Traîne : tranches de plus en plus opaques et épaisses vers la tête.
  const pieces: Array<{ pts: Pt[]; color: string; k: number }> = []
  if (head > tail) {
    const step = (head - tail) / SLICES
    for (let j = 0; j < SLICES; j++) {
      const k = (j + 1) / SLICES
      for (const s of coloredSlices(laser, tail + j * step, tail + (j + 1) * step)) {
        pieces.push({ ...s, k })
      }
    }
  }

  return (
    <g fill="none" strokeLinecap="butt" strokeLinejoin="round" pointerEvents="none">
      <defs>
        <filter id={glow} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <filter id={soft} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>

      <rect x={M} y={M} width={W * S} height={H * S} fill="#0f172a" fillOpacity={veil} />

      {/* Trace : le chemin déjà parcouru reste visible puis s'estompe. */}
      <g opacity={0.5 * traceAlpha}>
        {coloredSlices(laser, 0, head).map((s, i) => (
          <polyline key={i} points={pts(s.pts)} stroke={color(s.color)} strokeWidth={3} strokeDasharray="1 7" />
        ))}
      </g>

      {/* Contour sombre discret : garde les couleurs claires lisibles sur fond blanc. */}
      {pieces.map((s, i) => (
        <polyline key={`o${i}`} points={pts(s.pts)} stroke="#0f172a" strokeOpacity={edge(s.color) * s.k * s.k} strokeWidth={3 + 5 * s.k} />
      ))}
      {/* Halo */}
      <g filter={`url(#${glow})`}>
        {pieces.map((s, i) => (
          <polyline key={`h${i}`} points={pts(s.pts)} stroke={color(s.color)} strokeOpacity={0.8 * s.k} strokeWidth={8 + 12 * s.k} />
        ))}
      </g>
      {/* Faisceau */}
      <g filter={`url(#${soft})`}>
        {pieces.map((s, i) => (
          <polyline key={`b${i}`} points={pts(s.pts)} stroke={color(s.color)} strokeOpacity={s.k} strokeWidth={3 + 4 * s.k} />
        ))}
      </g>
      {/* Cœur blanc */}
      {pieces.map((s, i) => (
        <polyline key={`c${i}`} points={pts(s.pts)} stroke="#fff" strokeOpacity={0.9 * s.k * s.k} strokeWidth={1.8 * s.k} />
      ))}

      {/* Étincelles sur chaque rebond / changement de couleur */}
      {laser.hits.map(i => {
        const age = t - laser.cum[i]! / v
        if (age < 0 || age > SPARK_MS) return null
        const k = age / SPARK_MS
        const p = laser.nodes[i]!
        const c = color(laser.colors[i] ?? laser.colors[i - 1] ?? incoming!.beam)
        const big = i === laser.nodes.length - 1 && laser.absorbed
        return (
          <g key={`s${i}`}>
            <circle cx={p.x} cy={p.y} r={(big ? 6 : 3) + easeOut(k) * (big ? 22 : 13)}
              stroke={c} strokeWidth={2.5 * (1 - k)} strokeOpacity={1 - k} />
            <circle cx={p.x} cy={p.y} r={(big ? 7 : 4.5) * (1 - k)} fill="#fff" fillOpacity={1 - k}
              filter={`url(#${glow})`} />
          </g>
        )
      })}

      {/* Tête du rayon */}
      {flying && (
        <g>
          <circle cx={tip.p.x} cy={tip.p.y} r={11} fill={tipColor} fillOpacity={0.55} filter={`url(#${glow})`} />
          <circle cx={tip.p.x} cy={tip.p.y} r={5} fill={tipColor} stroke="#0f172a" strokeOpacity={0.35} strokeWidth={1.2} />
          <circle cx={tip.p.x} cy={tip.p.y} r={2.2} fill="#fff" />
        </g>
      )}
    </g>
  )
}
