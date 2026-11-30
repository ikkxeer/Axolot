import * as THREE from 'three'

/**
 * Branquias externas: 3 tallos por lado, cada uno con ~40 filamentos (fimbrias)
 * en dos hileras, como una pluma. Geometría en espacio del modelo.
 */

// tallos tipo tentáculo: salen de detrás de la cabeza y se curvan hacia atrás
const STALKS: [number, number, number][][] = [
  [[0.43, 0.27, 0.21], [0.39, 0.42, 0.28], [0.28, 0.58, 0.32], [0.12, 0.7, 0.3], [0.0, 0.74, 0.26]],
  [[0.41, 0.13, 0.31], [0.32, 0.19, 0.49], [0.19, 0.24, 0.62], [0.03, 0.25, 0.7], [-0.08, 0.22, 0.72]],
  [[0.44, -0.03, 0.33], [0.36, -0.07, 0.49], [0.24, -0.13, 0.6], [0.1, -0.21, 0.66], [0.0, -0.27, 0.66]],
]

interface Buf { pos: number[]; nor: number[]; gill: number[]; idx: number[] }

function tube(buf: Buf, curve: THREE.Curve<THREE.Vector3>, segs: number, radial: number, r0: number, r1: number, gill: (t: number) => [number, number, number, number]) {
  const frames = curve.computeFrenetFrames(segs, false)
  const base = buf.pos.length / 3
  const p = new THREE.Vector3()
  for (let s = 0; s <= segs; s++) {
    const t = s / segs
    curve.getPointAt(t, p)
    const N = frames.normals[s], B = frames.binormals[s]
    // punta redondeada: el radio cae suave al final
    const r = (r0 + (r1 - r0) * t) * (s === segs ? 0.35 : 1)
    const g = gill(t)
    for (let k = 0; k <= radial; k++) {
      const a = (k / radial) * Math.PI * 2
      const cx = Math.cos(a), sx = Math.sin(a)
      const nx = N.x * cx + B.x * sx, ny = N.y * cx + B.y * sx, nz = N.z * cx + B.z * sx
      buf.pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r)
      buf.nor.push(nx, ny, nz)
      buf.gill.push(...g)
    }
  }
  for (let s = 0; s < segs; s++) for (let k = 0; k < radial; k++) {
    const a = base + s * (radial + 1) + k
    const b = a + radial + 1
    buf.idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
}

export function buildGills(): THREE.BufferGeometry {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const buf: Buf = { pos: [], nor: [], gill: [], idx: [] }
  const tan = new THREE.Vector3(), P = new THREE.Vector3(), W = new THREE.Vector3(), D = new THREE.Vector3()

  for (const side of [1, -1]) {
    STALKS.forEach((pts, gi) => {
      const phase = gi * 1.9 + (side > 0 ? 0 : 0.7)
      const stalk = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z * side)), false, 'centripetal')
      tube(buf, stalk, 36, 12, 0.07, 0.026, (t) => [t, phase, side, 0])

      const lat = new THREE.Vector3(0, 0, side)
      const n = 24
      for (let i = 0; i < n; i++) {
        const t = 0.3 + (i / (n - 1)) * 0.7
        stalk.getPointAt(t, P)
        stalk.getTangentAt(t, tan)
        W.crossVectors(tan, lat).normalize()
        for (const s of [1, -1]) {
          const len = (0.075 * (1 - 0.35 * t) + 0.03) * (0.88 + rnd() * 0.24)
          const fph = phase + rnd() * 2.4
          D.copy(W).multiplyScalar(s).addScaledVector(tan, 0.45 + rnd() * 0.2).addScaledVector(lat, 0.1 + rnd() * 0.18).normalize()
          const a = P.clone()
          const b = P.clone().addScaledVector(D, len * 0.55)
          const c = P.clone().addScaledVector(D, len).addScaledVector(tan, len * (0.3 + rnd() * 0.15)).addScaledVector(W, s * len * 0.12)
          const f = new THREE.QuadraticBezierCurve3(a, b, c)
          tube(buf, f, 5, 8, 0.026 * (1 - 0.2 * t), 0.015, (u) => [t + u * 0.06, fph, side, 0.4 + u * 0.6])
        }
      }
    })
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nor, 3))
  g.setAttribute('aGill', new THREE.Float32BufferAttribute(buf.gill, 4))
  g.setIndex(buf.idx)
  const n = g.attributes.position.count
  g.setAttribute('aAnim', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4))
  g.setAttribute('aPivot', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3))
  return g
}

export const GILL_TIP = new THREE.Vector3(0.05, 0.73, 0.28)
