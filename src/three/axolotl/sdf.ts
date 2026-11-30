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

// ───── patas: hombro/codo/muñeca y cadera/rodilla/tobillo (lado +Z) ─────
export const FRONT = { s: [0.3, -0.07, 0.17], e: [0.39, -0.19, 0.355], w: [0.47, -0.285, 0.42] }
export const REAR = { s: [-0.36, -0.07, 0.17], e: [-0.46, -0.18, 0.37], w: [-0.39, -0.285, 0.45] }

// dedos: ángulo en el plano XZ (0 = hacia delante) y longitud
const FRONT_TOES = [[-0.55, 0.075], [-0.1, 0.09], [0.35, 0.088], [0.8, 0.07]]
const REAR_TOES = [[-0.9, 0.07], [-0.45, 0.088], [0.0, 0.098], [0.45, 0.09], [0.9, 0.072]]

function limb(x: number, y: number, z: number, L: typeof FRONT, toes: number[][], r0: number) {
  const [sx, sy, sz] = L.s, [ex, ey, ez] = L.e, [wx, wy, wz] = L.w
  let d = cone(x, y, z, sx, sy, sz, ex, ey, ez, r0, r0 * 0.78)
  d = smin(d, cone(x, y, z, ex, ey, ez, wx, wy, wz, r0 * 0.78, r0 * 0.62), 0.03)
  d = smin(d, ell(x - wx - 0.02, y - wy + 0.008, z - wz - 0.012, 0.058, 0.024, 0.055), 0.03)
  let t = 1e9
  for (let i = 0; i < toes.length; i++) {
    const a = toes[i][0] + 0.35, len = toes[i][1]
    const tx = wx + 0.02 + Math.cos(a) * len, tz = wz + 0.012 + Math.sin(a) * len
    t = min(t, cone(x, y, z, wx + 0.02, wy - 0.002, wz + 0.012, tx, wy - 0.012, tz, 0.019, 0.014))
  }
  return smin(d, t, 0.02)
}

export interface Parts {
  d: number
  core: number
  legs: number
  front: number
  groove: number
}

/** Evalúa el cuerpo completo y devuelve también las distancias por partes. */
export function parts(x: number, y: number, z: number, out: Parts): Parts {
  const az = Math.abs(z)

  // tronco + cabeza ancha y aplanada + hocico redondo
  // tronco con algo de vientre
  let torso = ell(x - 0.02, y, z, 0.6, 0.208, 0.248)
  torso = smin(torso, ell(x - 0.02, y + 0.055, z, 0.5, 0.16, 0.235), 0.08)
  const head = ell(x - 0.63, y - 0.005, z, 0.33, 0.18, 0.335)
  const snout = ell(x - 0.8, y + 0.018, z, 0.19, 0.138, 0.262)
  let d = smin(torso, smin(head, snout, 0.09), 0.14)

  // cola comprimida lateralmente
  const tail = cone(x, y * 1.12, z * 1.6, -0.34, 0, 0, -1.62, 0.025, 0, 0.2, 0.012) / 1.6
  d = smin(d, tail, 0.2)

  // relieve de los ojos y arco de las cejas
  d = smin(d, sph(x - 0.79, y - 0.1, az - 0.198, 0.052), 0.05)
  d = smin(d, ell(x - 0.755, y - 0.14, az - 0.165, 0.07, 0.03, 0.05), 0.045)
  // labio inferior algo más lleno: da volumen a la sonrisa
  d = smin(d, ell(x - 0.82, y + 0.075, z, 0.16, 0.06, 0.23), 0.05)
  // carrillos en la comisura
  d = smin(d, sph(x - 0.74, y + 0.04, az - 0.255, 0.05), 0.06)

  const core = d

  // patas
  const front = limb(x, y, az, FRONT, FRONT_TOES, 0.066)
  const rear = limb(x, y, az, REAR, REAR_TOES, 0.072)
  const legs = min(front, rear)
  d = smin(d, legs, 0.065)

  // sonrisa tallada siguiendo el contorno del hocico
  const xc = 0.982 - 1.75 * z * z
  const yc = -0.052 + 0.55 * z * z
  let groove = sqrt((x - xc) * (x - xc) + (y - yc) * (y - yc)) - 0.014
  groove += max(0, az - 0.225) * 3
  // (la boca se dibuja y se hunde en el shader: más limpia que tallarla en la malla)

  // fosas nasales
  d = smax(d, -sph(x - 0.968, y - 0.04, az - 0.075, 0.011), 0.007)

  out.d = d
  out.core = core
  out.legs = legs
  out.front = front - rear // <0 = pata delantera
  out.groove = groove
  return out
}

const tmp: Parts = { d: 0, core: 0, legs: 0, front: 0, groove: 0 }
export const sdf = (x: number, y: number, z: number) => parts(x, y, z, tmp).d

export const BOUNDS = { min: [-1.7, -0.4, -0.58], max: [1.06, 0.3, 0.58] }
