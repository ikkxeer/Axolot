import { PAL, SKINS, type Skin } from '../lib/palette'

/**
 * Ajolote pixel art generado por código (no hay imágenes): una rejilla de celdas
 * calculada con formas simples + pase de contorno. Así se puede animar, mirar a
 * ambos lados y cambiar de piel sin spritesheets.
 */
export const SW = 46
export const SH = 26

const BODY = 1, BELLY = 2, GILL = 3, FIN = 4, EYE = 5, BLUSH = 6, MOUTH = 7, LINE = 8, SHINE = 9

export function buildGrid(t: number): Uint8Array {
  const g = new Uint8Array(SW * SH)
  const set = (x: number, y: number, v: number, over = true) => {
    x = Math.round(x); y = Math.round(y)
    if (x < 0 || y < 0 || x >= SW || y >= SH) return
    if (!over && g[y * SW + x]) return
    g[y * SW + x] = v
  }
  const bob = Math.round(Math.sin(t * 2.2) * 0.6)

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
  set(39, 11 + bob, EYE); set(40, 11 + bob, EYE); set(39, 12 + bob, EYE); set(40, 12 + bob, EYE)
  set(39, 11 + bob, SHINE)
  set(38, 16 + bob, BLUSH); set(39, 16 + bob, BLUSH)
  set(42, 16 + bob, MOUTH); set(43, 16 + bob, MOUTH); set(41, 15 + bob, MOUTH)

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
    [EYE]: PAL.plum,
    [BLUSH]: shade(skin.gill, 1.12),
    [MOUTH]: shade(skin.gill, 0.62),
    [LINE]: shade(skin.gill, 0.5),
    [SHINE]: '#ffffff',
  } as Record<number, string>
}

/** Dibuja el sprite en un contexto 2D. `px` = tamaño de cada píxel del sprite. */
export function drawAxolotl(ctx: CanvasRenderingContext2D, ox: number, oy: number, px: number, t: number, skin: Skin, flip = false) {
  const grid = buildGrid(t)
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

// ─────────────── láminas ilustradas (se convierten en texturas WebGL) ───────────────
const rnd = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

function washes(ctx: CanvasRenderingContext2D, w: number, h: number, base: string, tints: string[], seed: number) {
  const r = rnd(seed)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  // manchas planas de acuarela (sin degradados)
  tints.forEach((c, i) => {
    ctx.fillStyle = c
    ctx.globalAlpha = 0.55
    ctx.beginPath()
    const cx = w * (0.2 + 0.6 * r()), cy = h * (0.15 + 0.7 * r()), rad = w * (0.28 + 0.2 * r())
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.3) {
      const rr = rad * (0.75 + 0.35 * r() + 0.05 * i)
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr
      a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
    }
    ctx.closePath(); ctx.fill()
  })
  ctx.globalAlpha = 1
}

export function drawPlate(canvas: HTMLCanvasElement, variant: 0 | 1 | 2) {
  const w = (canvas.width = 720)
  const h = (canvas.height = 900)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  const px = 11
  const sx = (w - SW * px) / 2

  if (variant === 0) {
    // estanque: musgo de píxeles, burbujas y el ajolote flotando
    washes(ctx, w, h, PAL.sky, ['#BFE3EE', '#CBEBDD', '#E2EEF8'], 11)
    const r = rnd(5)
    ctx.fillStyle = '#A9DCC6'
    for (let i = 0; i < 9; i++) {
      const bx = 40 + i * 76, bh = 120 + r() * 220
      for (let k = 0; k < bh / px; k++) ctx.fillRect(bx + Math.round(Math.sin(k * 0.7 + i) * 1.2) * px, h - (k + 1) * px, px * 2, px)
    }
    ctx.fillStyle = '#FFFFFF'
    ctx.globalAlpha = 0.8
    for (let i = 0; i < 14; i++) { const s = px * (1 + Math.floor(r() * 2)); ctx.fillRect(Math.round((r() * w) / px) * px, Math.round((r() * h * 0.7) / px) * px, s, s) }
    ctx.globalAlpha = 1
    drawAxolotl(ctx, sx, 300, px, 1.2, SKINS[0])
  } else if (variant === 1) {
    // escritorio: una ventana de píxeles y la mascota asomando
    washes(ctx, w, h, PAL.mint, ['#C4EADA', '#E2F6EE', '#CFE9F1'], 23)
    const wx = 70, wy = 110, ww = w - 140, wh = 470
    ctx.fillStyle = '#4A3B5C'; ctx.fillRect(wx + 12, wy + 12, ww, wh)
    ctx.fillStyle = '#FFF6EC'; ctx.fillRect(wx, wy, ww, wh)
    ctx.fillStyle = '#F7C6D3'; ctx.fillRect(wx, wy, ww, 44)
    ctx.fillStyle = '#4A3B5C'
    for (let i = 0; i < 3; i++) ctx.fillRect(wx + 20 + i * 26, wy + 15, 14, 14)
    for (let i = 0; i < 7; i++) ctx.fillRect(wx + 30, wy + 90 + i * 44, 120 + ((i * 71) % 260), 14)
    ctx.fillStyle = '#E4DBF6'; ctx.fillRect(wx + ww - 210, wy + 90, 170, 150)
    ctx.fillStyle = '#4A3B5C'; ctx.fillRect(0, h - 150, w, 8)
    drawAxolotl(ctx, sx + 30, h - 150 - SH * px + 12, px, 0.4, SKINS[1])
  } else {
    // cuatro pieles
    washes(ctx, w, h, PAL.lavender, ['#D9CCF2', '#F4DDEA', '#EBE4FA'], 37)
    SKINS.forEach((s, i) => {
      const p = 6
      const gx = (i % 2) * 330 + 28, gy = Math.floor(i / 2) * 400 + 90
      ctx.fillStyle = '#FFF6EC'; ctx.fillRect(gx, gy, 300, 340)
      ctx.fillStyle = s.bg === 'rose' ? PAL.rose : s.bg === 'peach' ? PAL.peach : s.bg === 'lavender' ? PAL.lavender : PAL.mint
      ctx.fillRect(gx + 14, gy + 14, 272, 230)
      drawAxolotl(ctx, gx + 150 - (SW * p) / 2, gy + 70, p, i * 0.9, s)
      ctx.fillStyle = PAL.plum
      ctx.font = '600 22px "Silkscreen", monospace'
      ctx.fillText(`0${i + 1} ${s.name.toUpperCase()}`, gx + 16, gy + 290)
    })
  }
}
