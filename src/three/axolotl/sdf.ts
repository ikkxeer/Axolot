/**
 * Campo de distancia del ajolote. +X apunta al hocico, +Y hacia arriba
 * y ±Z hacia los costados. El cuerpo se malla en un Web Worker.
 */
const { sqrt, max, min, sin, cos } = Math
const clamp = (v: number, a: number, b: number) => max(a, min(b, v))

function smin(a: number, b: number, k: number) {
  const h = max(k - Math.abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)

function ell(px: number, py: number, pz: number, rx: number, ry: number, rz: number) {
  const ax = px / rx, ay = py / ry, az = pz / rz
  const k0 = sqrt(ax * ax + ay * ay + az * az)
  const bx = ax / rx, by = ay / ry, bz = az / rz
  const k1 = sqrt(bx * bx + by * by + bz * bz)
  return k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -min(rx, ry, rz)
}

function cone(px: number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r1: number, r2: number) {
  const pax = px - ax, pay = py - ay, paz = pz - az
  const bax = bx - ax, bay = by - ay, baz = bz - az
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1)
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h
  return sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * h)
}

export const HEAD = { x: 0.60, y: 0.073, rx: 0.425, ry: 0.342, rz: 0.506 }
export const BODY_CENTER_X = 0.41
export const FRONT = { s: [0.29, -0.12, 0.18], e: [0.35, -0.238, 0.36], w: [0.46, -0.407, 0.50], palm: [0.49, -0.421, 0.523] }
export const REAR = { s: [-0.39, -0.085, 0.146], e: [-0.55, -0.19, 0.35], w: [-0.55, -0.387, 0.46], palm: [-0.53, -0.406, 0.482] }

function toeTips(palm: number[], angle: number, scale: number) {
  return [[-0.98, 0.098], [-0.39, 0.150], [0.23, 0.145], [0.91, 0.106]].map(([a, len]) => [
    palm[0] + cos(a + angle) * len * scale,
    palm[1] - 0.03,
    palm[2] + sin(a + angle) * len * scale,
  ])
}
const FRONT_TOES = toeTips(FRONT.palm, 0.52, 1)
const REAR_TOES = toeTips(REAR.palm, 0.40, 0.87)

function limb(x: number, y: number, z: number, L: typeof FRONT, toes: number[][], r: number) {
  const [sx, sy, sz] = L.s, [ex, ey, ez] = L.e, [wx, wy, wz] = L.w, [px, py, pz] = L.palm
  let d = cone(x, y, z, sx, sy, sz, ex, ey, ez, r, r * 0.76)
  d = smin(d, cone(x, y, z, ex, ey, ez, wx, wy, wz, r * 0.76, r * 0.56), 0.056)
  d = smin(d, ell(x - px, y - py, z - pz, 0.068, 0.042, 0.066), 0.031)
  for (const [tx, ty, tz] of toes) {
    const dx = tx - px, dz = tz - pz
    const toe = cone(x, y, z, px + dx * 0.22, py, pz + dz * 0.22, tx, ty, tz, 0.036, 0.024)
    d = smin(d, toe, 0.017)
  }
  return d
}

// La membrana y el núcleo de la cola comparten la misma línea central.
const TAIL_ROOT = -0.29
const TAIL_TIP = -1.72
export const FIN_TIP_X = -1.87
export function tailT(x: number) {
  return clamp((TAIL_ROOT - x) / (TAIL_ROOT - TAIL_TIP), 0, 1)
}
export const tailY = (t: number) => 0.004 + 0.16 * t + 0.205 * sin(Math.PI * t) ** 2
export const tailZ = (t: number) => t * t * (0.64 - 0.17 * t)
const tailHeight = (t: number) => 0.014 + 0.214 * (1 - t) ** 0.86

function tailDistance(x: number, y: number, z: number) {
  const t = tailT(x)
  const dy = y - tailY(t), dz = (z - tailZ(t)) * (1.17 + 0.75 * t)
  const dx = max(x - TAIL_ROOT, TAIL_TIP - x, 0)
  return (sqrt(dx * dx + dy * dy + dz * dz) - tailHeight(t)) * 0.8
}

/** Cavidad de la sonrisa con una pequeña ondulación del labio superior. */
function mouthShape(x: number, y: number, z: number) {
  if (x < 0.76 || Math.abs(z) > 0.29) return 1
  const w = z / 0.198
  const arc = w * w
  const cut = ell(x - 1.038 + 0.034 * arc, y + 0.093 - 0.029 * arc, z, 0.169, 0.085, 0.188)
  const upperLip = -0.055 + 0.022 * arc + 0.010 * cos(w * Math.PI * 1.45)
  const lowerLip = -0.175 + 0.114 * arc
  return smax(smax(cut, lowerLip - y, 0.012), y - upperLip, 0.013)
}

export interface Parts {
  d: number
  core: number
  legs: number
  front: number
}

export function parts(x: number, y: number, z: number, out: Parts): Parts {
  const head = ell(x - HEAD.x, y - HEAD.y, z, HEAD.rx, HEAD.ry, HEAD.rz)
  const jaw = ell(x - 0.654, y + 0.055, z, 0.357, 0.235, 0.453)
  const torso = ell(x + 0.065, y + 0.030, z, 0.607, 0.276, 0.333)
  let core = smin(torso, smin(head, jaw, 0.088), 0.158)
  if (x < -0.03) core = smin(core, tailDistance(x, y, z), 0.17)

  const az = Math.abs(z)
  // Fuera del contorno de la pata y su margen de unión, no puede modificar la superficie.
  const front = y < 0.12 && x > 0.063 && x < 0.78 ? limb(x, y, az, FRONT, FRONT_TOES, 0.119) : 1
  const rear = y < 0.14 && x > -0.75 && x < -0.18 ? limb(x, y, az, REAR, REAR_TOES, 0.111) : 1
  const legs = min(front, rear)
  const body = smin(core, legs, 0.087)

  out.d = smax(body, -mouthShape(x, y, z), 0.006)
  out.core = core
  out.legs = legs
  out.front = front - rear
  return out
}

const tmp: Parts = { d: 0, core: 0, legs: 0, front: 0 }
export const sdf = (x: number, y: number, z: number) => parts(x, y, z, tmp).d

export const BOUNDS = { min: [-1.78, -0.53, -0.77], max: [1.11, 0.49, 0.77] }
