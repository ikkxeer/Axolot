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

export const HEAD = { x: 0.60, y: 0.078, rx: 0.432, ry: 0.354, rz: 0.522 }
export const BODY_CENTER_X = 0.41
export const FRONT = { s: [0.28, -0.115, 0.19], e: [0.35, -0.245, 0.36], w: [0.45, -0.405, 0.49], palm: [0.48, -0.422, 0.515] }
export const REAR = { s: [-0.38, -0.085, 0.155], e: [-0.47, -0.215, 0.34], w: [-0.50, -0.395, 0.455], palm: [-0.49, -0.412, 0.478] }

function toeTips(palm: number[], angle: number, scale: number) {
  return [[-1.08, 0.132], [-0.38, 0.178], [0.28, 0.172], [0.98, 0.136]].map(([a, len]) => [
    palm[0] + cos(a + angle) * len * scale,
    palm[1] - 0.028,
    palm[2] + sin(a + angle) * len * scale,
  ])
}
const FRONT_TOES = toeTips(FRONT.palm, 0.50, 1.0)
const REAR_TOES = toeTips(REAR.palm, 0.36, 0.88)

function limb(x: number, y: number, z: number, L: typeof FRONT, toes: number[][], r: number) {
  const [sx, sy, sz] = L.s, [ex, ey, ez] = L.e, [wx, wy, wz] = L.w, [px, py, pz] = L.palm
  let d = cone(x, y, z, sx, sy, sz, ex, ey, ez, r, r * 0.82)
  d = smin(d, cone(x, y, z, ex, ey, ez, wx, wy, wz, r * 0.82, r * 0.68), 0.062)
  d = smin(d, ell(x - px, y - py, z - pz, 0.078, 0.048, 0.078), 0.036)
  for (const [tx, ty, tz] of toes) {
    const dx = tx - px, dz = tz - pz
    const toe = cone(x, y, z, px + dx * 0.24, py, pz + dz * 0.24, tx, ty, tz, 0.040, 0.027)
    d = smin(d, toe, 0.015)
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

/** Cavidad de la sonrisa abierta y suave, fiel a la hoja de modelo. */
function mouthShape(x: number, y: number, z: number) {
  if (x < 0.76 || Math.abs(z) > 0.29) return 1
  const w = z / 0.195
  const arc = w * w
  const cut = ell(x - 1.042 + 0.036 * arc, y + 0.095 - 0.030 * arc, z, 0.168, 0.088, 0.186)
  const upperLip = -0.054 + 0.024 * arc + 0.005 * cos(w * Math.PI * 1.2)
  const lowerLip = -0.178 + 0.118 * arc
  return smax(smax(cut, lowerLip - y, 0.013), y - upperLip, 0.014)
}

export interface Parts {
  d: number
  core: number
  legs: number
  front: number
}

export function parts(x: number, y: number, z: number, out: Parts): Parts {
  const head = ell(x - HEAD.x, y - HEAD.y, z, HEAD.rx, HEAD.ry, HEAD.rz)
  const jaw = ell(x - 0.656, y + 0.058, z, 0.365, 0.242, 0.468)
  const torso = ell(x + 0.065, y + 0.030, z, 0.607, 0.282, 0.340)
  let core = smin(torso, smin(head, jaw, 0.092), 0.162)
  if (x < -0.03) core = smin(core, tailDistance(x, y, z), 0.17)

  const az = Math.abs(z)
  // Fuera del contorno de la pata y su margen de unión, no puede modificar la superficie.
  const front = y < 0.12 && x > 0.063 && x < 0.80 ? limb(x, y, az, FRONT, FRONT_TOES, 0.128) : 1
  const rear = y < 0.14 && x > -0.75 && x < -0.16 ? limb(x, y, az, REAR, REAR_TOES, 0.120) : 1
  const legs = min(front, rear)
  const body = smin(core, legs, 0.088)

  out.d = smax(body, -mouthShape(x, y, z), 0.006)
  out.core = core
  out.legs = legs
  out.front = front - rear
  return out
}

const tmp: Parts = { d: 0, core: 0, legs: 0, front: 0 }
export const sdf = (x: number, y: number, z: number) => parts(x, y, z, tmp).d

export const BOUNDS = { min: [-1.78, -0.54, -0.79], max: [1.13, 0.50, 0.79] }
