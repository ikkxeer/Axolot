import { bg, hex, SKINS, type RGB } from '../lib/palette'

/**
 * Estado compartido entre el scroll (GSAP/ScrollTrigger) y el shader principal.
 * Los triggers escriben aquí; el bucle de render lo lee cada frame.
 */
export interface Pose {
  x: number
  y: number
  scale: number
  rx: number
  ry: number
  rz: number
  swim: number
}

export const scene = {
  colA: bg('sky') as RGB,
  colB: bg('sky') as RGB,
  ink: 0,
  origin: [0.9, -0.8] as [number, number],

  pose: { x: 0.5, y: -0.02, scale: 1.45, rx: 0.22, ry: -0.5, rz: 0, swim: 1 } as Pose,
  spin: 0, // giro (Y) de la sección Anatomía
  spin2: 0, // giro (Y) de la sección Pieles
  pixelA: 0, // pixelado propio de la sección Píxel (0..1)
  pixelFade: 1, // 1 → 0 al entrar en Pieles: devuelve la resolución
  reveal: 0, // aparición inicial del ajolote
  skinPos: 0, // 0..3, mezcla continua entre pieles
  body: hex(SKINS[0].body) as RGB,
  belly: hex(SKINS[0].belly) as RGB,
  gill: hex(SKINS[0].gill) as RGB,

  mouse: [0, 0] as [number, number], // espacio de pantalla normalizado (misma proyección que el shader)
  mouseTarget: [0, 0] as [number, number],
  mouseVel: 0,
  fit: 1,
  reduced: false,
}

const mixRGB = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

export function applySkin(pos: number) {
  const i = Math.max(0, Math.min(SKINS.length - 2, Math.floor(pos)))
  const f = Math.max(0, Math.min(1, pos - i))
  const a = SKINS[i]
  const b = SKINS[i + 1]
  scene.body = mixRGB(hex(a.body), hex(b.body), f)
  scene.belly = mixRGB(hex(a.belly), hex(b.belly), f)
  scene.gill = mixRGB(hex(a.gill), hex(b.gill), f)
}
