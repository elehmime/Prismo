import { useEffect, useId, useMemo, useState } from 'react'
import { BEAM, S, BOARD_W, BOARD_H } from '../lib/render.js'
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
  /** Longueur du faisceau visible derrière la tête, en unités SVG. */
  trail?: number
}

/** Durée maximale du trajet : les très longs rebonds accélèrent un peu. */
const MAX_TRAVEL_MS = 3800
/** Extinction une fois le rayon sorti. */
const FADE_MS = 700
/** Durée de vie d'un éclat sur un rebond. */
const FLARE_MS = 500
/** Tranches du faisceau : seule la queue s'estompe, le reste est plein. */
const SLICES = 16
/** Part du faisceau (côté queue) qui s'estompe. */
const TAIL_FADE = 0.45

const color = (beam: string) => BEAM[beam as keyof typeof BEAM] ?? BEAM.white
const pts = (p: Pt[]) => p.map(q => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')
const easeOut = (t: number) => 1 - (1 - t) ** 3
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Mélange une couleur hexadécimale avec du blanc (cœur du néon). */
const toWhite = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16)
  const ch = (s: number) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * k)
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`
}

/** Teintes claires : une ombre douce et un cœur plus soutenu les détachent du fond blanc. */
const LIGHT = new Set(['white', 'lemon', 'pink', 'skyBlue', 'lightOrange', 'lightPurple', 'lightGreen', 'yellow', 'gray'])
const LIGHT_HEX = new Set([...LIGHT].map(b => BEAM[b as keyof typeof BEAM]))

/** Assombrit une couleur hexadécimale (k = 0 : inchangée, 1 : noir). */
const toDark = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16)
  const ch = (s: number) => Math.round(((n >> s) & 255) * (1 - k))
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`
}
/** Couleur des branches de l'étoile : visible sur fond blanc. */
const spikeColor = (c: string) => (c === BEAM.white ? '#64748b' : LIGHT_HEX.has(c) ? toDark(c, 0.35) : c)

/**
 * Teintes des trois couches : cœur de la couleur du rayon, lueur proche teintée,
 * aura extérieure blanche. Les teintes claires ont un cœur un peu plus soutenu.
 */
const neon = (c: string) => ({
  halo: '#ffffff',
  glow: c === BEAM.black ? '#e2e8f0' : toWhite(c, 0.45),
  core: c === BEAM.white ? '#a3b1c4' : LIGHT_HEX.has(c) ? toDark(c, 0.12) : c
})

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Étoile scintillante : deux grandes branches, deux petites en diagonale, halo et point blanc. */
function Flare({ p, c, r, a, spin, blur }: { p: Pt; c: string; r: number; a: number; spin: number; blur: string }) {
  const spike = (len: number, w: number) => `0,${-len} ${w},0 0,${len} ${-w},0`
  return (
    <g transform={`translate(${p.x} ${p.y}) rotate(${spin})`} opacity={a}>
      <circle r={r * 0.9} fill={neon(c).halo} fillOpacity={0.55} filter={`url(#${blur})`} />
      <g fill={neon(c).halo} filter={`url(#${blur})`} opacity={0.9}>
        <polygon points={spike(r * 2.4, r * 0.22)} />
        <polygon points={spike(r * 2.4, r * 0.22)} transform="rotate(90)" />
      </g>
      <g fill={spikeColor(c)}>
        <polygon points={spike(r * 2, r * 0.09)} />
        <polygon points={spike(r * 2, r * 0.09)} transform="rotate(90)" />
        <polygon points={spike(r * 1.05, r * 0.07)} transform="rotate(45)" opacity={0.8} />
        <polygon points={spike(r * 1.05, r * 0.07)} transform="rotate(-45)" opacity={0.8} />
      </g>
      <circle r={r * 0.34} fill="#fff" stroke={spikeColor(c)} strokeWidth={1} />
    </g>
  )
}

export function LaserBeam({ incoming, speed = 340, trail = 3 * S }: Props) {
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
    const end = still ? 1400 + FADE_MS : travel + FADE_MS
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

  const wide = `laser-wide-${uid}`
  const near = `laser-near-${uid}`

  // Sans animation : la trajectoire complète s'affiche puis s'éteint.
  const head = still ? laser.total : Math.min(laser.total, v * t)
  const tail = still ? 0 : Math.max(0, v * t - trail)
  const endT = still ? 1400 : travel
  const lights = 1 - easeOut(Math.max(0, Math.min(1, (t - endT) / FADE_MS)))

  // Faisceau découpé en tranches : pleine intensité, sauf la queue qui s'estompe.
  const beams: Array<{ pts: Pt[]; c: string; a: number; light: boolean }> = []
  if (head > tail) {
    const step = (head - tail) / SLICES
    for (let j = 0; j < SLICES; j++) {
      const u = (j + 0.5) / SLICES
      const a = (still ? 1 : smooth(0, TAIL_FADE, u)) * lights
      for (const s of coloredSlices(laser, tail + j * step, tail + (j + 1) * step)) {
        beams.push({ pts: s.pts, c: color(s.color), a, light: LIGHT.has(s.color) })
      }
    }
  }

  const tip = pointAt(laser, head)
  const tipColor = color(laser.colors[tip.seg] ?? incoming!.beam)
  const flying = !still && v * t < laser.total + 4
  const twinkle = 1 + 0.12 * Math.sin(t / 45)

  return (
    <g fill="none" strokeLinecap="butt" strokeLinejoin="round" pointerEvents="none">
      <defs>
        {/* Région en coordonnées du plateau : un trait droit a une boîte de hauteur nulle,
            ce qui coupait le halo des tirs parfaitement horizontaux ou verticaux. */}
        <filter id={wide} filterUnits="userSpaceOnUse" x={0} y={0} width={BOARD_W} height={BOARD_H}>
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id={near} filterUnits="userSpaceOnUse" x={0} y={0} width={BOARD_W} height={BOARD_H}>
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>

      {/* Ombre douce sous les rayons clairs, pour qu'ils restent visibles sur fond blanc. */}
      <g filter={`url(#${near})`}>
        {beams.filter(b => b.light).map((b, i) => (
          <polyline key={`d${i}`} points={pts(b.pts)} stroke="#0f172a" strokeOpacity={0.22 * b.a} strokeWidth={5} />
        ))}
      </g>

      {/* Halo large */}
      <g filter={`url(#${wide})`}>
        {beams.map((b, i) => (
          <polyline key={`w${i}`} points={pts(b.pts)} stroke={neon(b.c).halo} strokeOpacity={b.a} strokeWidth={16} />
        ))}
      </g>
      {/* Lueur proche */}
      <g filter={`url(#${near})`}>
        {beams.map((b, i) => (
          <polyline key={`n${i}`} points={pts(b.pts)} stroke={neon(b.c).glow} strokeOpacity={0.9 * b.a} strokeWidth={6} />
        ))}
      </g>
      {/* Cœur presque blanc, teinté de la couleur du rayon */}
      {beams.map((b, i) => (
        <polyline key={`c${i}`} points={pts(b.pts)} stroke={neon(b.c).core} strokeOpacity={b.a} strokeWidth={2.6} />
      ))}

      {/* Éclats sur chaque rebond / changement de couleur */}
      {!still && laser.hits.map(i => {
        const age = t - laser.cum[i]! / v
        if (age < 0 || age > FLARE_MS) return null
        const k = age / FLARE_MS
        const big = i === laser.nodes.length - 1 && laser.absorbed
        const c = color(laser.colors[i] ?? laser.colors[i - 1] ?? incoming!.beam)
        return (
          <Flare key={`f${i}`} p={laser.nodes[i]!} c={c} blur={near}
            r={(big ? 13 : 8) * (0.6 + 0.6 * easeOut(Math.min(1, k * 3)))}
            a={(1 - k) * lights} spin={k * 25} />
        )
      })}

      {/* Tête du rayon : étoile scintillante */}
      {flying && <Flare p={tip.p} c={tipColor} r={9 * twinkle} a={1} spin={0} blur={near} />}
    </g>
  )
}
