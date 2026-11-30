import { PAL, type Skin } from '../lib/palette'

/**
 * Ajolote pixel art generado por código (no hay imágenes): una rejilla de celdas
 * calculada con formas simples + pase de contorno. Así se puede animar, mirar a
 * ambos lados y cambiar de piel sin spritesheets.
 */
export const SW = 46
export const SH = 26

const BODY = 1, BELLY = 2, GILL = 3, FIN = 4, EYE = 5, BLUSH = 6, MOUTH = 7, LINE = 8, SHINE = 9

export interface SpriteOpts { eyesClosed?: boolean; mouthOpen?: boolean; still?: boolean; happy?: boolean }

export function buildGrid(t: number, o: SpriteOpts = {}): Uint8Array {
  const g = new Uint8Array(SW * SH)
  const set = (x: number, y: number, v: number, over = true) => {
    x = Math.round(x); y = Math.round(y)
    if (x < 0 || y < 0 || x >= SW || y >= SH) return
    if (!over && g[y * SW + x]) return
    g[y * SW + x] = v
  }
  const bob = o.happy ? Math.round(Math.abs(Math.sin(t * 9)) * -2) : Math.round(Math.sin(t * 2.2) * 0.6)
  if (o.still) t = t * 0.25

  // cuerpo + cabeza
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      const yy = y - bob
      const b = ((x - 24) / 12.5) ** 2 + ((yy - 14) / 5.4) ** 2
      const h = ((x - 36) / 8.2) ** 2 + ((yy - 14.5) / 6.2) ** 2
      if (b < 1 || h < 1) set(x, y, yy >= 17.2 ? BELLY : BODY)
    }
  }
  // cola con ondulación + aleta
  for (let x = 1; x <= 14; x++) {
    const u = (x - 1) / 13
    const cy = 14 + bob + Math.sin(t * 4.6 + x * 0.5) * (1 - u) * 2.6
    const half = 0.7 + 4.1 * u
    for (let y = Math.floor(cy - half); y <= Math.ceil(cy + half); y++) {
      if (Math.abs(y - cy) <= half) set(x, y, y > cy + half * 0.35 ? BELLY : BODY, false)
    }
    const fin = 3.4 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.92) + 0.6
    for (let y = Math.floor(cy - half - fin); y < Math.floor(cy - half); y++) set(x, y, FIN, false)
    if (u > 0.2) set(x, Math.ceil(cy + half) + 1, FIN, false)
  }
  // patas (se alternan)
  const step = Math.sin(t * 5) > 0 ? 1 : 0
  const legs: [number, number, number][] = [
    [31, 19, step], [16, 19, 1 - step], [28, 19, 1 - step], [13, 19, step],
  ]
  legs.forEach(([lx, ly, s], i) => {
    const far = i > 1
    for (let k = 0; k < 4; k++) set(lx, ly + k + bob - (s && k === 3 ? 1 : 0), far ? BODY : BELLY, false)
    set(lx + 1, ly + 3 + bob - s, far ? BODY : BELLY, false)
    set(lx - 0, ly + 3 + bob - s, far ? BODY : BELLY, false)
  })
  // branquias: tres plumas que se mecen
  const feather = (bx: number, by: number, tx: number, ty: number, sway: number) => {
    const n = 14
    for (let i = 0; i <= n; i++) {
      const k = i / n
      const x = bx + (tx - bx) * k + Math.sin(t * 4 + sway + k * 2) * 1.1 * k
      const y = by + (ty - by) * k
      set(x, y, GILL)
      if (k > 0.35 && i % 3 === 0) { set(x - 1, y, GILL); set(x + 1.2, y - 0.4, GILL) }
    }
  }
  feather(31, 9 + bob, 26, 1, 0)
  feather(33, 8.5 + bob, 31, 0, 1.6)
  feather(31, 11 + bob, 24, 6, 3.2)
  // ojo, mejilla, sonrisa
  if (o.eyesClosed) { set(38, 12 + bob, EYE); set(39, 12 + bob, EYE); set(40, 12 + bob, EYE) }
  else if (o.happy) { set(38, 12 + bob, EYE); set(39, 11 + bob, EYE); set(40, 12 + bob, EYE) }
  else { set(39, 11 + bob, EYE); set(40, 11 + bob, EYE); set(39, 12 + bob, EYE); set(40, 12 + bob, EYE); set(39, 11 + bob, SHINE) }
  set(38, 16 + bob, BLUSH); set(39, 16 + bob, BLUSH)
  if (o.mouthOpen) { set(41, 16 + bob, MOUTH); set(42, 16 + bob, MOUTH); set(43, 16 + bob, MOUTH); set(42, 17 + bob, MOUTH); set(43, 17 + bob, MOUTH) }
  else { set(42, 16 + bob, MOUTH); set(43, 16 + bob, MOUTH); set(41, 15 + bob, MOUTH) }

  // contorno (las branquias no lo llevan para que sigan siendo plumas finas)
  const out = new Uint8Array(g)
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      if (g[y * SW + x]) continue
      const nb = [g[y * SW + x - 1], g[y * SW + x + 1], g[(y - 1) * SW + x], g[(y + 1) * SW + x]]
      if (nb.some((v) => v && v !== GILL)) out[y * SW + x] = LINE
    }
  }
  return out
}

const shade = (hexColor: string, k: number) => {
  const n = parseInt(hexColor.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)))
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`
}

export function colorsFor(skin: Skin) {
  return {
    [BODY]: skin.body,
    [BELLY]: skin.belly,
    [GILL]: skin.gill,
    [FIN]: shade(skin.body, 0.93),
    [EYE]: PAL.berry,
    [BLUSH]: shade(skin.gill, 1.12),
    [MOUTH]: shade(skin.gill, 0.62),
    [LINE]: shade(skin.gill, 0.5),
    [SHINE]: '#ffffff',
  } as Record<number, string>
}

/** Dibuja el sprite en un contexto 2D. `px` = tamaño de cada píxel del sprite. */
export function drawAxolotl(ctx: CanvasRenderingContext2D, ox: number, oy: number, px: number, t: number, skin: Skin, flip = false, o: SpriteOpts = {}) {
  const grid = buildGrid(t, o)
  const col = colorsFor(skin)
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      const v = grid[y * SW + x]
      if (!v) continue
      ctx.fillStyle = col[v]
      const xx = flip ? SW - 1 - x : x
      ctx.fillRect(Math.round(ox + xx * px), Math.round(oy + y * px), Math.ceil(px), Math.ceil(px))
    }
  }
}

