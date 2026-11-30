/**
 * Campo de distancia con signo (SDF) del ajolote. Unidades: el animal mide ~2.7.
 * Eje +X = hacia el hocico, +Y = arriba, ±Z = costados. Todo en escalares para que
 * el mallado en el worker sea rápido (sin objetos temporales).
 */

const sqrt = Math.sqrt
const max = Math.max
const min = Math.min
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)

export function smin(a: number, b: number, k: number) {
  const h = max(k - Math.abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)

function ell(px: number, py: number, pz: number, rx: number, ry: number, rz: number) {
  const ax = px / rx, ay = py / ry, az = pz / rz
  const k0 = sqrt(ax * ax + ay * ay + az * az)
  const bx = px / (rx * rx), by = py / (ry * ry), bz = pz / (rz * rz)
  const k1 = sqrt(bx * bx + by * by + bz * bz)
  return (k0 * (k0 - 1)) / max(k1, 1e-6)
}

function cone(px: number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r1: number, r2: number) {
  const pax = px - ax, pay = py - ay, paz = pz - az
  const bax = bx - ax, bay = by - ay, baz = bz - az
  const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0, 1)
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h
  return sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * h)
}

const sph = (px: number, py: number, pz: number, r: number) => sqrt(px * px + py * py + pz * pz) - r

// ───── patas regordetas: hombro/codo/muñeca y cadera/rodilla/tobillo (lado +Z) ─────
export const FRONT = { s: [0.25, -0.12, 0.18], e: [0.33, -0.25, 0.33], w: [0.41, -0.355, 0.4] }
export const REAR = { s: [-0.36, -0.1, 0.18], e: [-0.45, -0.23, 0.34], w: [-0.41, -0.345, 0.44] }

// dedos: ángulo en el plano XZ (0 = hacia delante) y longitud
const FRONT_TOES = [[-0.55, 0.085], [0.0, 0.098], [0.52, 0.095], [1.05, 0.08]]
const REAR_TOES = [[-1.0, 0.08], [-0.45, 0.095], [0.1, 0.1], [0.65, 0.085]]

function limb(x: number, y: number, z: number, L: typeof FRONT, toes: number[][], r0: number) {
  const [sx, sy, sz] = L.s, [ex, ey, ez] = L.e, [wx, wy, wz] = L.w
  let d = cone(x, y, z, sx, sy, sz, ex, ey, ez, r0, r0 * 0.82)
  d = smin(d, cone(x, y, z, ex, ey, ez, wx, wy, wz, r0 * 0.82, r0 * 0.68), 0.04)
  d = smin(d, ell(x - wx - 0.02, y - wy + 0.005, z - wz - 0.012, 0.072, 0.03, 0.07), 0.035)
  let t = 1e9
  for (let i = 0; i < toes.length; i++) {
    const a = toes[i][0] + 0.3, len = toes[i][1]
    const tx = wx + 0.02 + Math.cos(a) * len, tz = wz + 0.012 + Math.sin(a) * len
    // dedos gorditos con la yema redonda
    t = min(t, cone(x, y, z, wx + 0.02, wy - 0.004, wz + 0.012, tx, wy - 0.014, tz, 0.027, 0.024))
    t = min(t, sph(x - tx, y - wy + 0.014, z - tz, 0.029))
  }
  return smin(d, t, 0.025)
}

export interface Parts {
  d: number
  core: number
  legs: number
  front: number
  groove: number // distancia a la superficie de la boca abierta (0 = interior de la boca)
}

/** Boca abierta en forma de D: elipsoide recortado por la curva del labio superior. */
export function mouthShape(x: number, y: number, z: number) {
  // sonrisa: el fondo y el labio superior suben hacia las comisuras
  const m = ell(x - 0.99, y + 0.09 - 1.1 * z * z, z, 0.13, 0.062, 0.175)
  const lip = y - (-0.05 + 1.25 * z * z)
  return smax(m, lip, 0.012)
}

/** Ajolote estilizado: cabeza grande y redonda, cuerpo rechoncho, cola corta. */
export function parts(x: number, y: number, z: number, out: Parts): Parts {
  const az = Math.abs(z)

  // cabeza grande y redonda + mofletes/barbilla
  const head = ell(x - 0.6, y - 0.05, z, 0.4, 0.31, 0.465)
  const jaw = ell(x - 0.66, y + 0.085, z, 0.34, 0.2, 0.42)
  const h = smin(head, jaw, 0.1)

  // tronco rechoncho con barriguita
  let torso = ell(x, y + 0.02, z, 0.52, 0.22, 0.26)
  torso = smin(torso, ell(x, y + 0.075, z, 0.44, 0.17, 0.25), 0.08)
  let d = smin(torso, h, 0.18)

  // cola
  const tail = cone(x, y * 1.02, z * 1.45, -0.3, 0, 0, -1.56, 0.03, 0, 0.21, 0.022) / 1.45
  d = smin(d, tail, 0.2)

  const core = d

  // patas
  const front = limb(x, y, az, FRONT, FRONT_TOES, 0.085)
  const rear = limb(x, y, az, REAR, REAR_TOES, 0.09)
  const legs = min(front, rear)
  d = smin(d, legs, 0.07)

  // boca abierta
  const mo = mouthShape(x, y, z)
  d = smax(d, -mo, 0.01)

  out.d = d
  out.core = core
  out.legs = legs
  out.front = front - rear // <0 = pata delantera
  out.groove = Math.abs(mo)
  return out
}

const tmp: Parts = { d: 0, core: 0, legs: 0, front: 0, groove: 0 }
export const sdf = (x: number, y: number, z: number) => parts(x, y, z, tmp).d

export const BOUNDS = { min: [-1.66, -0.47, -0.62], max: [1.08, 0.44, 0.62] }
