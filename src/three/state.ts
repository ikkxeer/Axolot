import { bg, type RGB } from '../lib/palette'

/** Encuadre de un capítulo: dónde está el ajolote y desde dónde lo mira la cámara. */
export interface Pose {
  x: number; y: number; z: number
  ry: number; rx: number; rz: number
  s: number
  az: number; el: number; dist: number
  portrait: number
  energy: number
}

/**
 * Estado compartido: los ScrollTriggers escriben, el bucle de render lee.
 * Varios escritores nunca tocan el mismo campo (los extras son aditivos).
 */
export const scene = {
  colA: bg('sky') as RGB,
  colB: bg('sky') as RGB,
  ink: 0,
  origin: [0.4, -1.1] as [number, number],

  pose: { x: 0.35, y: -0.05, z: 0, ry: -0.75, rx: 0.06, rz: 0, s: 1, az: 0, el: 0.12, dist: 7, energy: 0.35, portrait: 0 } as Pose,
  orbit: 0, // giro extra de cámara (Anatomía)
  turn: 0, // giro extra del ajolote (Pieles)
  pixelA: 0,
  pixelFade: 1,
  reveal: 0,
  skinPos: 0,
  hide: 0, // 1 = el 3D cede el sitio al sprite (Escritorio)
  scroll: 0,

  mouse: [0, 0] as [number, number],
  mouseTarget: [0, 0] as [number, number],
  mouseVel: 0,
  pointerPx: [-999, -999] as [number, number],
  reduced: false,

  // ventana del escritorio (portada): el ajolote vive dentro y la sigue si la arrastras
  followEl: null as HTMLElement | null,
  followW: 1,
  // ajustes que el visitante puede cambiar
  night: 0,
  lookAtCursor: true,
  party: 0,
  turbo: 0,
  poke: 0, // cada incremento = el ajolote se agita contento
  clip: 1, // 1 = el 3D queda recortado dentro de la ventana de la portada; 0 = libre
  lastInput: performance.now(), // última interacción (para dormirse por inactividad)
  scrollSpeed: 0, // velocidad del scroll (px/frame, suavizada)
  pet: 0, // 1 = el sprite vive en la parte baja de la pantalla
  petFrom: [0, 0] as [number, number], // desde dónde cae al aparecer
}

if (import.meta.env.DEV) (window as unknown as { __scene: typeof scene }).__scene = scene
