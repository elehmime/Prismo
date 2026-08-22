import { useEffect, useRef } from 'react'
import * as THREE from 'three'

type Vec3 = [number, number, number]

export interface Gem3DProps {
  /** côté du rendu en px */
  size?: number
  /** tours par minute */
  speed?: number
  /** couleur de la pierre */
  color?: string
  /** couleur des étincelles */
  sparkleColor?: string
  className?: string
}

export function Gem3D({
  size = 320,
  speed = 4,
  color = '#D63E7A',
  sparkleColor = '#FFB3D1',
  className,
}: Gem3DProps) {
  const mount = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = mount.current
    if (!el) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
    camera.position.set(0, 0.9, 6.2)
    camera.lookAt(0, -0.1, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(size, size)
    el.appendChild(renderer.domElement)

    const gem = new THREE.Group()
    scene.add(gem)

    const SEG = 8
    // couronne : table octogonale en haut, ceinture en bas
    const crown = new THREE.CylinderGeometry(0.62, 1.15, 0.62, SEG)
    crown.translate(0, 0.31, 0)
    // pavillon : de la ceinture vers la pointe
    const pavilion = new THREE.CylinderGeometry(1.15, 0, 1.95, SEG)
    pavilion.translate(0, -0.975, 0)

    const stone = new THREE.MeshPhongMaterial({
      color: new THREE.Color(color),
      specular: 0xffffff,
      shininess: 90,
      flatShading: true,
    })
    const ink = new THREE.MeshBasicMaterial({
      color: 0x2e0a20,
      side: THREE.BackSide,
    })
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x2e0a20 })

    const geos = [crown, pavilion]
    geos.forEach(geo => {
      gem.add(new THREE.Mesh(geo, stone))

      // silhouette cartoon : coque inversée
      const hull = new THREE.Mesh(geo, ink)
      hull.scale.setScalar(1.05)
      gem.add(hull)

      // arêtes des facettes
      gem.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), edgeMat))
    })

    gem.rotation.x = 0.18
    gem.position.y = 0.35

    // --- étincelles : étoiles à 4 branches, toujours face caméra ---
    const R = 1
    const k = R * 0.22
    const pts: Vec3[] | number[][] = [
      [0, R], [k, k], [R, 0], [k, -k],
      [0, -R], [-k, -k], [-R, 0], [-k, k],
    ]
    const starShape = new THREE.Shape()
    starShape.moveTo(pts[0][0], pts[0][1])
    pts.slice(1).forEach(([x, y]) => starShape.lineTo(x, y))
    starShape.closePath()
    const starGeo = new THREE.ShapeGeometry(starShape)

    const sparkleDefs: { pos: Vec3; size: number; phase: number }[] = [
      { pos: [1.55, 1.3, 0.5], size: 0.36, phase: 0 },
      { pos: [-1.6, 0.15, 0.2], size: 0.26, phase: 2.1 },
      { pos: [1.2, -1.45, -0.3], size: 0.2, phase: 4.0 },
    ]

    /* Ramène une position dans le frustum, en gardant le rayon de l'étoile
       plus une marge à l'intérieur du cadre. aspect = 1 ici. */
    const fwd = camera.getWorldDirection(new THREE.Vector3())
    const clampToView = ([x, y, z]: Vec3, radius: number): Vec3 => {
      const dist = (z - camera.position.z) / fwd.z
      const half = Math.tan((camera.fov * Math.PI) / 360) * dist - radius - 0.06
      const cx = camera.position.x + fwd.x * dist
      const cy = camera.position.y + fwd.y * dist
      const clamp = (v: number, c: number) =>
        Math.min(Math.max(v, c - half), c + half)
      return [clamp(x, cx), clamp(y, cy), z]
    }

    const sparkles = sparkleDefs.map(({ pos, size: sz, phase }) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(sparkleColor),
        transparent: true,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(starGeo, mat)
      const p = clampToView(pos, sz)
      mesh.position.set(p[0], p[1], p[2])
      scene.add(mesh)
      return { mesh, mat, size: sz, phase }
    })

    scene.add(new THREE.AmbientLight(0xffd6e6, 0.55))
    const key = new THREE.DirectionalLight(0xffffff, 1.15)
    key.position.set(3, 4, 5)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xff9ec4, 0.7)
    rim.position.set(-4, 1, -3)
    scene.add(rim)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const rate = (speed * Math.PI * 2) / 60 // rad/s
    let raf = 0
    let last = performance.now()

    const loop = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      if (!reduce) gem.rotation.y += rate * dt

      const t = now / 1000
      sparkles.forEach(({ mesh, mat, size: sz, phase }) => {
        // sin redressé puis élevé au carré : pic bref, longue extinction
        const pulse = reduce ? 0.8 : Math.max(0, Math.sin(t * 1.6 + phase)) ** 2
        mesh.scale.setScalar(sz * (0.3 + 0.7 * pulse))
        mat.opacity = 0.15 + 0.85 * pulse
        mesh.quaternion.copy(camera.quaternion) // billboard
        if (!reduce) mesh.rotateZ(t * 0.4 + phase)
      })

      renderer.render(scene, camera)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      geos.forEach(g => g.dispose())
      starGeo.dispose()
      sparkles.forEach(({ mat }) => mat.dispose())
      stone.dispose()
      ink.dispose()
      edgeMat.dispose()
      renderer.dispose()
      el.removeChild(renderer.domElement)
    }
  }, [size, speed, color, sparkleColor])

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

export default Gem3D
