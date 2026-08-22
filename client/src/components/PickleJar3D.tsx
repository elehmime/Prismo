import { useEffect, useRef } from 'react'
import * as THREE from 'three'

type Vec3 = [number, number, number]

export interface PickleJar3DProps {
  /** côté du rendu en px */
  size?: number
  /** tours par minute */
  speed?: number
  /** lignes de l'étiquette */
  lines?: [string, string, string]
  className?: string
}

const INK = 0x3b2b4a
const PINK = '#f6c6da'
const PINK_LINE = '#e79ec0'
const GLASS = 0xa9d8dc
const LID = 0xf3f0e8
const RING = 0x8b8f9a
const BRINE = 0xa8c96b
const BRINE_TOP = 0xc6e084
const WATER_Y = 0.86

/** Étiquette dessinée sur canvas, utilisée comme texture. */
function makeLabel(lines: [string, string, string]): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')!

  g.fillStyle = PINK
  g.fillRect(0, 0, 512, 512)

  g.strokeStyle = PINK_LINE
  g.lineWidth = 2
  for (let i = 40; i < 512; i += 42) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke()
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke()
  }

  g.strokeStyle = '#3b2b4a'
  g.lineWidth = 10
  g.strokeRect(18, 18, 476, 476)

  g.fillStyle = '#3b2b4a'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const sizes = [66, 52, 82]
  const ys = [140, 215, 300]
  lines.forEach((line, i) => {
    g.save()
    g.translate(256, ys[i])
    g.rotate((i - 1) * 0.012) // léger désalignement, tracé main
    g.font = `900 ${sizes[i]}px "Arial Black", "Helvetica", sans-serif`
    g.fillText(line, 0, 0)
    g.restore()
  })

  g.strokeStyle = '#3b2b4a'
  g.lineWidth = 7
  g.beginPath()
  g.moveTo(256, 360); g.lineTo(330, 415); g.lineTo(256, 470); g.lineTo(182, 415)
  g.closePath(); g.stroke()
  g.fillStyle = '#f5e06a'
  g.beginPath()
  g.moveTo(256, 386); g.lineTo(298, 414); g.lineTo(256, 452); g.lineTo(214, 414)
  g.closePath(); g.fill(); g.stroke()

  const tex = new THREE.CanvasTexture(c)
  tex.anisotropy = 4
  return tex
}

/** Peau de cornichon : fond vert, marbrures sombres, points pâles. */
function makePickleSkin(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')!

  g.fillStyle = '#6ba84f'
  g.fillRect(0, 0, 256, 256)

  // marbrures longitudinales
  g.strokeStyle = 'rgba(52,106,44,.55)'
  g.lineWidth = 9
  for (let i = 0; i < 14; i++) {
    const x = (i * 37) % 256
    g.beginPath()
    g.moveTo(x, 0)
    g.bezierCurveTo(x + 22, 80, x - 20, 170, x + 8, 256)
    g.stroke()
  }

  // points pâles
  for (let i = 0; i < 90; i++) {
    const x = (i * 71) % 256
    const y = (i * 137) % 256
    g.fillStyle = i % 3 === 0 ? 'rgba(212,232,150,.7)' : 'rgba(140,190,96,.6)'
    g.beginPath()
    g.arc(x, y, 2.5 + (i % 4), 0, Math.PI * 2)
    g.fill()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/**
 * Cornichon : sphère étirée puis déplacée le long de ses normales par un bruit
 * déterministe (somme de sinus) — d'où les verrues. L'étirement est appliqué
 * avant le déplacement pour que les bosses restent isotropes.
 */
function makePickleGeo(len: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.3, 16, 11)
  geo.scale(1, len, 1)
  geo.computeVertexNormals()

  const pos = geo.attributes.position as THREE.BufferAttribute
  const nrm = geo.attributes.normal as THREE.BufferAttribute
  const v = new THREE.Vector3()
  const n = new THREE.Vector3()

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    n.fromBufferAttribute(nrm, i)
    const wart =
      Math.sin(v.x * 21 + seed) * Math.cos(v.y * 13 - seed) * Math.sin(v.z * 19 + seed * 0.6)
    const taper = Math.sin(v.x * 3.1 + v.z * 2.7 + seed)
    v.addScaledVector(n, 0.026 * wart + 0.012 * taper)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

export function PickleJar3D({
  size = 320,
  speed = 8,
  lines = ["PRISMO'S", 'ARTISANAL', 'PICKLES'],
  className,
}: PickleJar3DProps) {
  const mount = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = mount.current
    if (!el) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
    camera.position.set(0, 0.5, 7.4)
    camera.lookAt(0, -0.05, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(size, size)
    el.appendChild(renderer.domElement)

    const jar = new THREE.Group()
    scene.add(jar)

    const disposables: { dispose(): void }[] = []
    const track = <T extends { dispose(): void }>(o: T): T => {
      disposables.push(o)
      return o
    }

    const inkMat = track(
      new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }),
    )
    const outline = (mesh: THREE.Mesh, s = 1.045) => {
      const hull = new THREE.Mesh(mesh.geometry, inkMat)
      hull.scale.setScalar(s)
      hull.position.copy(mesh.position)
      hull.rotation.copy(mesh.rotation)
      jar.add(hull)
    }

    // --- bocal : profil tourné au tour ---
    const profile = [
      [0, -1.25], [0.72, -1.25], [1.02, -1.12], [1.12, -0.9],
      [1.12, 0.72], [1.02, 0.96], [0.86, 1.06], [0.86, 1.12],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    const bodyGeo = track(new THREE.LatheGeometry(profile, 40))
    const glassMat = track(
      new THREE.MeshPhongMaterial({
        color: GLASS,
        transparent: true,
        opacity: 0.34,
        shininess: 100,
        specular: 0xffffff,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    const body = new THREE.Mesh(bodyGeo, glassMat)
    body.renderOrder = 4
    jar.add(body)
    outline(body, 1.03)

    // --- cornichons ---
    const skin = track(makePickleSkin())
    const pickleMats = [0x7ab659, 0x5c9a45].map(c =>
      track(
        new THREE.MeshPhongMaterial({
          color: c,
          map: skin,
          shininess: 55,
          specular: 0x9fd08a,
          flatShading: true,
        }),
      ),
    )
    const pickles: { pos: Vec3; rot: Vec3; len: number }[] = [
      { pos: [-0.42, -0.58, 0.18], rot: [0.2, 0, 0.9], len: 2.0 },
      { pos: [0.44, -0.52, -0.2], rot: [-0.3, 0.4, -0.6], len: 1.85 },
      { pos: [-0.08, 0.0, -0.3], rot: [0.5, 0, 0.25], len: 2.2 },
      { pos: [0.5, 0.12, 0.24], rot: [0.1, 0, -1.25], len: 1.8 },
      { pos: [-0.5, 0.42, 0.05], rot: [-0.2, 0.3, 0.5], len: 1.9 },
      { pos: [0.06, 0.5, -0.12], rot: [0.35, 0, -0.2], len: 1.6 },
    ]
    pickles.forEach(({ pos, rot, len }, i) => {
      const geo = track(makePickleGeo(len, i * 1.7 + 0.4))
      const m = new THREE.Mesh(geo, pickleMats[i % 2])
      m.position.set(...pos)
      m.rotation.set(...rot)
      jar.add(m)
    })

    // --- saumure : volume + surface + trait de niveau ---
    const brineGeo = track(
      new THREE.CylinderGeometry(1.09, 0.99, WATER_Y + 1.22, 40, 1, true),
    )
    const brineMat = track(
      new THREE.MeshPhongMaterial({
        color: BRINE,
        transparent: true,
        opacity: 0.3,
        shininess: 60,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    const brine = new THREE.Mesh(brineGeo, brineMat)
    brine.position.y = (WATER_Y - 1.22) / 2
    brine.renderOrder = 2
    jar.add(brine)

    const surfGeo = track(new THREE.CircleGeometry(1.09, 40))
    const surfMat = track(
      new THREE.MeshPhongMaterial({
        color: BRINE_TOP,
        transparent: true,
        opacity: 0.55,
        shininess: 90,
        specular: 0xffffff,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    const surface = new THREE.Mesh(surfGeo, surfMat)
    surface.rotation.x = -Math.PI / 2
    surface.position.y = WATER_Y
    surface.renderOrder = 3
    jar.add(surface)

    const lineGeo = track(new THREE.TorusGeometry(1.095, 0.013, 6, 48))
    const lineMat = track(new THREE.MeshBasicMaterial({ color: 0x4e7a3a }))
    const waterline = new THREE.Mesh(lineGeo, lineMat)
    waterline.rotation.x = Math.PI / 2
    waterline.position.y = WATER_Y
    waterline.renderOrder = 3
    jar.add(waterline)

    // --- couvercle ---
    const lidGeo = track(new THREE.CylinderGeometry(0.94, 0.94, 0.4, 32))
    const lidMat = track(new THREE.MeshPhongMaterial({ color: LID, shininess: 25 }))
    const lid = new THREE.Mesh(lidGeo, lidMat)
    lid.position.y = 1.34
    jar.add(lid)
    outline(lid)

    const ringGeo = track(new THREE.CylinderGeometry(0.9, 0.9, 0.16, 32))
    const ringMat = track(new THREE.MeshPhongMaterial({ color: RING, shininess: 60 }))
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.position.y = 1.1
    jar.add(ring)

    // --- étiquette collée sur la paroi ---
    const labelTex = track(makeLabel(lines))
    const arc = 1.5
    const labelGeo = track(
      new THREE.CylinderGeometry(1.14, 1.14, 1.5, 32, 1, true, -arc / 2, arc),
    )
    const labelMat = track(
      new THREE.MeshPhongMaterial({ map: labelTex, side: THREE.DoubleSide, shininess: 8 }),
    )
    const label = new THREE.Mesh(labelGeo, labelMat)
    label.position.y = -0.05
    label.renderOrder = 5
    jar.add(label)

    jar.rotation.x = 0.08

    scene.add(new THREE.AmbientLight(0xffffff, 0.62))
    const key = new THREE.DirectionalLight(0xffffff, 1.0)
    key.position.set(3, 4, 5)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xbdf0c4, 0.55)
    rim.position.set(-4, 1, -3)
    scene.add(rim)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const rate = (speed * Math.PI * 2) / 60 // rad/s
    let raf = 0
    let last = performance.now()

    const loop = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      if (!reduce) jar.rotation.y += rate * dt
      renderer.render(scene, camera)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      disposables.forEach(d => d.dispose())
      renderer.dispose()
      el.removeChild(renderer.domElement)
    }
  }, [size, speed, lines, className])

  return (
    <div
      ref={mount}
      className={className}
      style={{ width: size, height: size }}
      role="status"
      aria-label="Chargement"
    />
  )
}

export default PickleJar3D
