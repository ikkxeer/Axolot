import * as THREE from 'three'

type Point = [number, number, number]

/** Tres pares de tallos, abiertos en abanico suave detrás de la cara. */
const STALKS: Point[][] = [
  [[0.33, 0.20, 0.28], [0.25, 0.36, 0.37], [0.15, 0.54, 0.44], [0.12, 0.68, 0.55], [0.11, 0.70, 0.67]],
  [[0.35, 0.10, 0.37], [0.30, 0.17, 0.52], [0.23, 0.24, 0.67], [0.24, 0.31, 0.81], [0.26, 0.30, 0.93]],
  [[0.37, -0.045, 0.37], [0.33, -0.075, 0.51], [0.30, -0.082, 0.66], [0.31, -0.045, 0.80], [0.33, -0.068, 0.89]],
]

interface Buf { pos: number[]; nor: number[]; gill: number[]; idx: number[] }

function tube(
  buf: Buf, curve: THREE.Curve<THREE.Vector3>, segs: number, radial: number,
  radius: (t: number) => number, gill: (t: number) => [number, number, number, number],
  breadth = 1,
) {
  const frames = curve.computeFrenetFrames(segs, false)
  const base = buf.pos.length / 3
  const p = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const length = curve.getLength()
  for (let s = 0; s < segs; s++) {
    const t = s / segs
    curve.getPointAt(t, p)
    const N = frames.normals[s], B = frames.binormals[s], T = frames.tangents[s]
    const r = radius(t)
    const dr = (radius(Math.min(1, t + 0.01)) - radius(Math.max(0, t - 0.01))) / (length * (s === 0 ? 0.01 : 0.02))
    const g = gill(t)
    for (let k = 0; k < radial; k++) {
      const a = k / radial * Math.PI * 2
      const c = Math.cos(a), sn = Math.sin(a)
      normal.copy(N).multiplyScalar(c * breadth).addScaledVector(B, sn)
      buf.pos.push(p.x + normal.x * r, p.y + normal.y * r, p.z + normal.z * r)
      normal.copy(N).multiplyScalar(c / breadth).addScaledVector(B, sn).addScaledVector(T, -dr).normalize()
      buf.nor.push(normal.x, normal.y, normal.z)
      buf.gill.push(...g)
    }
  }
  const tipIndex = buf.pos.length / 3
  buf.pos.push(...curve.getPointAt(1, p).toArray())
  buf.nor.push(...frames.tangents[segs].toArray())
  buf.gill.push(...gill(1))
  for (let s = 0; s < segs; s++) for (let k = 0; k < radial; k++) {
    const start = base + s * radial
    const a = start + k, b = start + (k + 1) % radial
    if (s === segs - 1) buf.idx.push(a, b, tipIndex)
    else buf.idx.push(a, b, a + radial, b, b + radial, a + radial)
  }
}

function stalkRadius(t: number) {
  return (0.072 + 0.016 * Math.sin(Math.PI * t) - 0.056 * t) * Math.sqrt(1 - t ** 12)
}

export function buildGills(): THREE.BufferGeometry {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const buf: Buf = { pos: [], nor: [], gill: [], idx: [] }
  const tangent = new THREE.Vector3(), point = new THREE.Vector3()
  const across = new THREE.Vector3(), back = new THREE.Vector3(), direction = new THREE.Vector3()
  const rows = [
    { count: 28, edge: 1, depth: 0.16, length: 1.05 },
    { count: 24, edge: -1, depth: -0.12, length: 0.80 },
    { count: 16, edge: 0.59, depth: -0.76, length: 0.86 },
    { count: 8, edge: -0.32, depth: -0.83, length: 0.68 },
  ]
  for (const side of [1, -1]) {
    STALKS.forEach((points, gi) => {
      const phase = gi * 1.9 + (side > 0 ? 0 : 0.7)
      const stalk = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z * side)))
      tube(buf, stalk, 28, 12, stalkRadius, (t) => [t, phase, side, 0])

      const plane = new THREE.Vector3(0.92, 0.12 - 0.24 * gi, (0.33 - 0.10 * gi) * side)
      for (const row of rows) {
        for (let i = 0; i < row.count; i++) {
          const t = 0.19 + ((i + rnd() * 0.65) / row.count) * 0.80
          stalk.getPointAt(t, point)
          stalk.getTangentAt(t, tangent)
          across.crossVectors(tangent, plane).normalize().multiplyScalar(-side)
          back.crossVectors(across, tangent).normalize().multiplyScalar(-side)
          const len = (0.046 + 0.114 * Math.sin(Math.PI * t) ** 0.7) * row.length * (0.80 + rnd() * 0.38)
          const r = stalkRadius(t)
          const a = point.clone().addScaledVector(across, r * row.edge * 0.73).addScaledVector(back, r * row.depth)
          direction.copy(across).multiplyScalar(row.edge).addScaledVector(back, (row.depth + rnd() * 0.40 - 0.20) * 0.60).addScaledVector(tangent, 0.16).normalize()
          const b = a.clone().addScaledVector(direction, len * 0.55)
          const c = a.clone().addScaledVector(direction, len * 0.78).addScaledVector(tangent, len * (0.62 + rnd() * 0.32))
          // El extremo vuelve hacia el tallo como las barbas de una pluma.
          const shoulder = c.clone().lerp(b, 0.32).addScaledVector(back, len * (0.08 + 0.07 * row.depth))
          const strand = new THREE.CubicBezierCurve3(a, b, shoulder, c)
          const fullness = (0.013 + rnd() * 0.005) * (1 - 0.22 * t)
          // Cada filamento comparte la fase del tallo en el punto de unión.
          tube(buf, strand, 6, 5, (u) => fullness * (0.96 + 0.26 * Math.sin(Math.PI * u) - 0.28 * u) * Math.sqrt(1 - u ** 7), (u) => [t, phase, side, 0.20 + u * 0.80], 1.35)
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
  const anim = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) anim[i * 4] = 1
  g.setAttribute('aAnim', new THREE.BufferAttribute(anim, 4))
  return g
}

export const GILL_TIP = new THREE.Vector3(...STALKS[0][4])
