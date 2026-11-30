import * as THREE from 'three'
import { gsap } from 'gsap'
import { FULL_VERT, INK_FRAG } from './shaders'
import { hex, PAL } from '../lib/palette'
import { EASE } from '../lib/eases'

/** Mancha de tinta a pantalla completa, sobre el contenido (menú, carga, saltos). */
export const wipe = { cover: 0, reveal: 0, origin: [0, 0] as [number, number], color: hex(PAL.bubble), active: false }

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

export function mountInkLayer(canvas: HTMLCanvasElement) {
  let r: THREE.WebGLRenderer
  try {
    r = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: false })
  } catch {
    return () => {}
  }
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25))
  r.setClearColor(0x000000, 0)
  r.outputColorSpace = THREE.LinearSRGBColorSpace
  const mat = new THREE.ShaderMaterial({
    vertexShader: FULL_VERT, fragmentShader: INK_FRAG, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uCover: { value: 0 }, uReveal: { value: 0 }, uOrigin: { value: new THREE.Vector2() }, uColor: { value: new THREE.Vector3() } },
  })
  const tri = new THREE.BufferGeometry()
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
  const mesh = new THREE.Mesh(tri, mat)
  mesh.frustumCulled = false
  const sc = new THREE.Scene()
  sc.add(mesh)
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const resize = () => {
    r.setSize(window.innerWidth, window.innerHeight, false)
    const v = new THREE.Vector2()
    r.getDrawingBufferSize(v)
    mat.uniforms.uRes.value.copy(v)
  }
  resize()
  window.addEventListener('resize', resize)
  let t = 0, was = false
  const tick = (_: number, dt: number) => {
    if (!wipe.active) { if (was) { r.clear(); was = false } return }
    was = true
    t += dt / 1000
    const u = mat.uniforms
    u.uTime.value = t
    u.uCover.value = wipe.cover
    u.uReveal.value = wipe.reveal
    u.uOrigin.value.set(...wipe.origin)
    u.uColor.value.set(...wipe.color)
    r.clear()
    r.render(sc, cam)
  }
  gsap.ticker.add(tick)
  return () => { gsap.ticker.remove(tick); window.removeEventListener('resize', resize); r.dispose() }
}
