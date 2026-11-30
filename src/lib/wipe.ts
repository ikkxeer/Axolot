import { gsap } from 'gsap'
import { hex, PAL } from './palette'
import { EASE } from './eases'

/** Mancha de tinta a pantalla completa, sobre el contenido (menú, carga, saltos). */
export const wipe = { cover: 0, reveal: 0, origin: [0, 0] as [number, number], color: hex(PAL.night), active: false }

export const toWorld = (x: number, y: number): [number, number] => {
  const w = window.innerWidth, h = window.innerHeight
  return [(x * 2 - w) / h, -(y * 2 - h) / h]
}

export function coverScreen(at: [number, number], dur = 1.15) {
  Object.assign(wipe, { origin: at, cover: 0, reveal: 0, active: true })
  return gsap.to(wipe, { cover: 1, duration: dur, ease: EASE.ink })
}

export function revealScreen(at: [number, number], dur = 1.35) {
  Object.assign(wipe, { origin: at, cover: 1, reveal: 0, active: true })
  return gsap.to(wipe, {
    reveal: 1, duration: dur, ease: EASE.ink,
    onComplete: () => Object.assign(wipe, { cover: 0, reveal: 0, active: false }),
  })
}

