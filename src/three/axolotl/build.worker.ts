/// <reference lib="webworker" />
import { BOUNDS, FIN_TIP_X, FRONT, HEAD, REAR, parts, sdf, tailT, tailY, tailZ, type Parts } from './sdf'

/**
 * Malla del cuerpo con "surface nets" sobre el SDF + aletas membranosas.
 * Corre en un Web Worker: el hilo principal sigue animando la pantalla de carga.
 */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function buildBody(h: number) {
  const [x0, y0, z0] = BOUNDS.min
  const [x1, y1, z1] = BOUNDS.max
  const nx = Math.ceil((x1 - x0) / h) + 1
  const ny = Math.ceil((y1 - y0) / h) + 1
  const nz = Math.ceil((z1 - z0) / h) + 1
  const f = new Float32Array(nx * ny * nz)
  for (let k = 0; k < nz; k++) {
    const z = z0 + k * h
    for (let j = 0; j < ny; j++) {
      const y = y0 + j * h
      const row = nx * (j + ny * k)
      for (let i = 0; i < nx; i++) f[row + i] = sdf(x0 + i * h, y, z)
    }
  }
  const at = (i: number, j: number, k: number) => f[i + nx * (j + ny * k)]

  // ─ vértices: uno por celda que cruza la superficie (media de los cruces de arista)
  const cell = new Int32Array(nx * ny * nz).fill(-1)
  const pos: number[] = []
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  const v = new Float32Array(8)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0
    for (let c = 0; c < 8; c++) {
      const val = at(i + corners[c][0], j + corners[c][1], k + corners[c][2])
      v[c] = val
      if (val < 0) inside++
    }
    if (inside === 0 || inside === 8) continue
    let sx = 0, sy = 0, sz = 0, n = 0
    for (const [a, b] of edges) {
      const va = v[a], vb = v[b]
      if ((va < 0) === (vb < 0)) continue
      const t = va / (va - vb)
      sx += corners[a][0] + (corners[b][0] - corners[a][0]) * t
      sy += corners[a][1] + (corners[b][1] - corners[a][1]) * t
      sz += corners[a][2] + (corners[b][2] - corners[a][2]) * t
      n++
    }
    cell[i + nx * (j + ny * k)] = pos.length / 3
    pos.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h)
  }

  // ─ caras: un quad por cada arista de la rejilla que cruza la superficie
  const idx: number[] = []
  const C = (i: number, j: number, k: number) => cell[i + nx * (j + ny * k)]
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) idx.push(a, c, b, a, d, c)
    else idx.push(a, b, c, a, c, d)
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s0 = at(i, j, k) < 0
    if (s0 !== at(i + 1, j, k) < 0) quad(C(i, j, k), C(i, j - 1, k), C(i, j - 1, k - 1), C(i, j, k - 1), s0)
    if (s0 !== at(i, j + 1, k) < 0) quad(C(i, j, k), C(i, j, k - 1), C(i - 1, j, k - 1), C(i - 1, j, k), s0)
    if (s0 !== at(i, j, k + 1) < 0) quad(C(i, j, k), C(i - 1, j, k), C(i - 1, j - 1, k), C(i, j - 1, k), s0)
  }

  // ─ proyección a la superficie + normales por gradiente + máscaras de color/animación
  const count = pos.length / 3
  const P = new Float32Array(pos)
  const N = new Float32Array(count * 3)
  const mask = new Float32Array(count * 4) // vientre, mejilla, profundidad de la boca, pata
  const anim = new Float32Array(count * 4) // cabeza, pata, fase, -
  const pivot = new Float32Array(count * 3)
  const leg2 = new Float32Array(count * 4) // codo (xyz) + peso del antebrazo
  const leg3 = new Float32Array(count * 4) // muñeca (xyz) + peso de los dedos
  const e = 0.0035
  const pr: Parts = { d: 0, core: 0, legs: 0, front: 0 }
  for (let q = 0; q < count; q++) {
    let x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2]
    for (let it = 0; it < 2; it++) {
      const d = sdf(x, y, z)
      let gx = sdf(x + e, y, z) - sdf(x - e, y, z)
      let gy = sdf(x, y + e, z) - sdf(x, y - e, z)
      let gz = sdf(x, y, z + e) - sdf(x, y, z - e)
      const gl = Math.hypot(gx, gy, gz) || 1
      gx /= gl; gy /= gl; gz /= gl
      x -= gx * d; y -= gy * d; z -= gz * d
      if (it === 1) { N[q * 3] = gx; N[q * 3 + 1] = gy; N[q * 3 + 2] = gz }
    }
    P[q * 3] = x; P[q * 3 + 1] = y; P[q * 3 + 2] = z
    const ny_ = N[q * 3 + 1]

    parts(x, y, z, pr)
    const legW = smooth(-0.02, 0.05, pr.core - pr.legs)
    const isFront = pr.front < 0
    const side = z >= 0 ? 1 : -1
    const L = isFront ? FRONT : REAR

    const chin = smooth(0.32, 0.92, x) * smooth(-0.01, -0.27, y)
    const belly = Math.max(smooth(0.08, -0.63, ny_), chin) * (1 - legW * 0.72)
    const cx = x - 0.83, cy = y + 0.005, cz = Math.abs(z) - 0.37
    const cheek = Math.exp(-(cx * cx * 65 + cy * cy * 95 + cz * cz * 95))
    const mouth = Math.max(0, -pr.core) * smooth(0.80, 0.87, x)
    mask.set([belly, cheek, mouth, legW], q * 4)

    const headW = smooth(0.10, 0.40, x) * (1 - legW)
    // marcha en diagonal: delantera izq. con trasera dcha.
    const phase = (isFront ? 0 : Math.PI) + (side > 0 ? 0 : Math.PI)
    anim.set([headW, legW, phase, isFront ? 1 : 0], q * 4)
    pivot.set([L.s[0], L.s[1], L.s[2] * side], q * 3)
    // articulaciones: proyección sobre el eje hombro→muñeca
    const az = Math.abs(z)
    const dx = L.w[0] - L.s[0], dy = L.w[1] - L.s[1], dz = L.w[2] - L.s[2]
    const tt = ((x - L.s[0]) * dx + (y - L.s[1]) * dy + (az - L.s[2]) * dz) / (dx * dx + dy * dy + dz * dz)
    const lowerW = legW * smooth(0.38, 0.6, tt)
    const toeW = legW * smooth(0.035, 0.085, Math.hypot(x - L.palm[0], az - L.palm[2])) * smooth(0.75, 0.95, tt)
    leg2.set([L.e[0], L.e[1], L.e[2] * side, lowerW], q * 4)
    leg3.set([L.palm[0], L.palm[1], L.palm[2] * side, toeW], q * 4)
  }

  // corrige la orientación de cada triángulo con el gradiente
  const I = new Uint32Array(idx)
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2]
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx
    const dot = fx * (N[a] + N[b] + N[c]) + fy * (N[a + 1] + N[b + 1] + N[c + 1]) + fz * (N[a + 2] + N[b + 2] + N[c + 2])
    if (dot < 0) { const tmp = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = tmp }
  }
  return { position: P, normal: N, index: I, mask, anim, pivot, leg2, leg3 }
}

/** Intersección del núcleo con el plano medio de la membrana. */
function surfaceY(x: number, far: number, mid: number, z: number) {
  if (sdf(x, mid, z) > 0) return mid
  let a = far, b = mid
  for (let i = 0; i < 20; i++) {
    const m = (a + b) / 2
    if (sdf(x, m, z) > 0) a = m
    else b = m
  }
  return (a + b) / 2
}

function buildFin() {
  const cols = 96, rows = 11
  const start = -0.24
  const P: number[] = [], V: number[] = [], idx: number[] = []
  for (const side of [1, -1]) {
    const offset = P.length / 3
    for (let c = 0; c < cols; c++) {
      const u = Math.sin(c / (cols - 1) * Math.PI * 0.5)
      const x = start + (FIN_TIP_X - start) * u
      const t = tailT(x)
      const center = tailY(t) + 0.008 * smooth(0.84, 1, u)
      const z = tailZ(t) + 0.022 * smooth(0.84, 1, u)
      const surface = surfaceY(x, center + side * 0.40, center, z)
      // Onda suave y festoneada en el borde de la aleta (como en la hoja de modelo)
      const wave = 1 + 0.068 * Math.sin(u * 15 - 0.2) + 0.030 * Math.sin(u * 27 + 1.1)
      // Remate redondeado en gota, evitando el corte cuadrado en la punta
      const end = Math.max(0, (u - 0.66) / 0.34)
      const taper = Math.pow(Math.max(0, 1 - end * end), 0.62)
      const height = (side > 0
        ? 0.340 * smooth(0.0, 0.56, u)
        : 0.215 * smooth(0.14, 0.60, u)) * wave * taper
      // La base queda dentro de la piel y se une a la mitad opuesta en la punta.
      const root = surface - side * 0.017 * (1 - smooth(0.80, 0.94, u))
      const tip = surface + side * height
      for (let r = 0; r < rows; r++) {
        const w = r / (rows - 1)
        const pleat = Math.sin(2 * Math.PI * (u * 7.5 + 0.32 * w * w)) * w * w
        const camber = 0.15 * Math.sin(w * Math.PI * 0.8) + 0.072 * pleat
        P.push(x, root + (tip - root) * w, z + side * height * camber)
        V.push(w, u)
      }
    }

    for (let c = 0; c < cols - 1; c++) for (let r = 0; r < rows - 1; r++) {
      const a = offset + c * rows + r, b = a + rows
      if (side > 0) idx.push(a, a + 1, b, b, a + 1, b + 1)
      else idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  return { position: new Float32Array(P), fin: new Float32Array(V), index: new Uint32Array(idx) }
}

function eyeCenter() {
  const dir = [0.805, 0.044, 0.635]
  let t = 0
  while (t < 0.65 && sdf(HEAD.x + dir[0] * t, HEAD.y + dir[1] * t, dir[2] * t) < 0) t += 0.001
  const inset = t - 0.016
  const x = HEAD.x + dir[0] * inset, y = HEAD.y + dir[1] * inset, z = dir[2] * inset
  return { x, y, z, yaw: Math.atan2(z / (HEAD.rz ** 2), (x - HEAD.x) / (HEAD.rx ** 2)) }
}

self.onmessage = (ev: MessageEvent<{ res: number }>) => {
  const t0 = performance.now()
  const body = buildBody(ev.data.res)
  const fin = buildFin()
  const eye = eyeCenter()
  const ms = performance.now() - t0
  ;(self as unknown as Worker).postMessage({ body, fin, eye, ms }, [
    body.position.buffer, body.normal.buffer, body.index.buffer, body.mask.buffer, body.anim.buffer, body.pivot.buffer, body.leg2.buffer, body.leg3.buffer,
    fin.position.buffer, fin.fin.buffer, fin.index.buffer,
  ])
}
