import { gsap } from 'gsap'
import { hex } from '../lib/palette'
import { PAL } from '../lib/palette'
import { EASE } from '../lib/eases'

/** Estado de la capa de transición de tinta (cubre / descubre la pantalla). */
export const wipe = {
  cover: 0,
  reveal: 0,
  origin: [0, 0] as [number, number],
  color: hex(PAL.plum),
  active: false,
}

export const toWorld = (x: number, y: number): [number, number] => {
  const w = window.innerWidth
  const h = window.innerHeight
  return [(x * 2 - w) / h, -(y * 2 - h) / h]
}

export function coverScreen(at: [number, number], dur = 1.15) {
  wipe.origin = at
  wipe.cover = 0
  wipe.reveal = 0
  wipe.active = true
  return gsap.to(wipe, { cover: 1, duration: dur, ease: EASE.ink })
}

export function revealScreen(at: [number, number], dur = 1.35) {
  wipe.origin = at
  wipe.cover = 1
  wipe.reveal = 0
  wipe.active = true
  return gsap.to(wipe, {
    reveal: 1,
    duration: dur,
    ease: EASE.ink,
    onComplete: () => {
      wipe.cover = 0
      wipe.reveal = 0
      wipe.active = false
    },
  })
}
