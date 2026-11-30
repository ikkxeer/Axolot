import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { buildGills, GILL_TIP } from './gills'
import { makeMaterials, makeUniforms, type AxoUniforms } from './materials'

export interface SkinColors { body: string; belly: string; gill: string; spots: number }

/** Puntos de interés en espacio del modelo (para etiquetas HTML ancladas al 3D). */
export const ANCHORS = {
  gills: GILL_TIP.clone(),
  eye: new THREE.Vector3(0.8, 0.12, 0.2),
  smile: new THREE.Vector3(0.975, -0.05, 0.06),
  tail: new THREE.Vector3(-1.25, 0.2, 0),
  hand: new THREE.Vector3(0.52, -0.31, 0.47),
}

/**
 * Ajolote procedural de alta calidad. Si existe `/models/axolotl.glb` (glTF binario),
 * se usa ese modelo en su lugar, centrado y escalado al mismo tamaño.
 */
export class Axolotl {
  readonly group = new THREE.Group()
  readonly pivot = new THREE.Group()
  readonly U: AxoUniforms = makeUniforms()
  readonly ready: Promise<void>
  custom = false

  private swimPhase = 0
  private blinkT = 2.5
  private blinkV = 0
  private yaw = 0
  private pitch = 0

  constructor() {
    this.group.add(this.pivot)
    this.ready = this.load()
  }

  private async load() {
    if (await this.tryGlb()) return
    const mats = makeMaterials(this.U)
    this.mats = mats
    this.mats.gill.sheenColor.copy(this.U.uBelly.value)
    this.mats.body.sheenColor.copy(this.U.uBelly.value)
    const data = await new Promise<any>((resolve, reject) => {
      const w = new Worker(new URL('./build.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e) => { resolve(e.data); w.terminate() }
      w.onerror = (e) => { reject(e); w.terminate() }
      const coarse = window.matchMedia('(pointer: coarse)').matches
      w.postMessage({ res: coarse ? 0.0145 : 0.0118 })
    })

    // cuerpo
    const bg = new THREE.BufferGeometry()
    bg.setAttribute('position', new THREE.BufferAttribute(data.body.position, 3))
    bg.setAttribute('normal', new THREE.BufferAttribute(data.body.normal, 3))
    bg.setAttribute('aMask', new THREE.BufferAttribute(data.body.mask, 4))
    bg.setAttribute('aAnim', new THREE.BufferAttribute(data.body.anim, 4))
    bg.setAttribute('aPivot', new THREE.BufferAttribute(data.body.pivot, 3))
    bg.setIndex(new THREE.BufferAttribute(data.body.index, 1))
    bg.computeBoundingSphere()
    const body = new THREE.Mesh(bg, mats.body)
    body.renderOrder = 1

    // aletas membranosas
    const fg = new THREE.BufferGeometry()
    const fn = data.fin.position.length / 3
    fg.setAttribute('position', new THREE.BufferAttribute(data.fin.position, 3))
    fg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(fn * 3).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3))
    fg.setAttribute('aFin', new THREE.BufferAttribute(data.fin.fin, 2))
    fg.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(fn * 4), 4))
    fg.setAttribute('aPivot', new THREE.BufferAttribute(new Float32Array(fn * 3), 3))
    fg.setIndex(new THREE.BufferAttribute(data.fin.index, 1))
    const fin = new THREE.Mesh(fg, mats.fin)
    fin.renderOrder = 3

    // branquias
    const gills = new THREE.Mesh(buildGills(), mats.gill)
    gills.renderOrder = 2

    // ojos
    const [ex, ey, ez] = data.eye as number[]
    const eyes: THREE.BufferGeometry[] = []
    for (const s of [1, -1]) {
      const g = new THREE.SphereGeometry(0.043, 28, 20)
      g.translate(ex, ey, ez * s)
      const n = g.attributes.position.count
      g.setAttribute('aCenter', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [ex, ey, ez * s][i % 3]), 3))
      g.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4))
      g.setAttribute('aPivot', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
      eyes.push(g)
    }
    const eyeMesh = new THREE.Mesh(mergeSimple(eyes), mats.eye)
    ANCHORS.eye.set(ex, ey + 0.02, ez)

    for (const m of [body, fin, gills, eyeMesh]) { m.frustumCulled = false; this.pivot.add(m) }
    // centrado: el animal mide de -1.76 a 1.0 en X
    this.pivot.position.x = 0.36
    if (import.meta.env.DEV) console.info(`[axolotl] malla en ${Math.round(data.ms)} ms · ${data.body.position.length / 3} vértices`)
  }

  private async tryGlb() {
    try {
      const res = await fetch('/models/axolotl.glb')
      if (!res.ok) return false
      const buf = await res.arrayBuffer()
      if (new TextDecoder().decode(buf.slice(0, 4)) !== 'glTF') return false
      const gltf = await new GLTFLoader().parseAsync(buf, '/models/')
      const root = gltf.scene
      const box = new THREE.Box3().setFromObject(root)
      const size = box.getSize(new THREE.Vector3())
      const s = 2.7 / Math.max(size.x, size.y, size.z)
      root.scale.setScalar(s)
      root.position.copy(box.getCenter(new THREE.Vector3()).multiplyScalar(-s))
      this.pivot.add(root)
      this.custom = true
      return true
    } catch {
      return false
    }
  }

  private mats: ReturnType<typeof makeMaterials> | null = null

  setSkin(c: SkinColors) {
    if (this.mats) {
      this.mats.gill.sheenColor.set(c.belly)
      this.mats.body.sheenColor.set(c.belly)
    }
    this.U.uBody.value.set(c.body)
    this.U.uBelly.value.set(c.belly)
    this.U.uGill.value.set(c.gill)
    this.U.uSpots.value = c.spots
  }

  /** dt en segundos. look: dirección del cursor (-1..1). energy: nado 0..1. */
  update(dt: number, time: number, look: { x: number; y: number }, energy: number, flare: number) {
    const U = this.U
    U.uTime.value = time
    this.swimPhase += dt * (2.2 + energy * 2.6)
    U.uSwimPhase.value = this.swimPhase
    U.uSwim.value = 0.45 + energy * 0.75
    U.uPaddle.value = 0.25 + energy * 0.5
    const k = 1 - Math.pow(0.004, dt)
    this.yaw += (THREE.MathUtils.clamp(look.x, -1, 1) * 0.42 - this.yaw) * k
    this.pitch += (THREE.MathUtils.clamp(look.y, -1, 1) * 0.2 - this.pitch) * k
    U.uHeadYaw.value = this.yaw
    U.uHeadPitch.value = this.pitch
    U.uGillFlare.value += (flare - U.uGillFlare.value) * (1 - Math.pow(0.02, dt))

    // parpadeo
    this.blinkT -= dt
    if (this.blinkT < 0) { this.blinkV = 1; this.blinkT = 2.5 + Math.random() * 4 }
    this.blinkV = Math.max(0, this.blinkV - dt * 7)
    U.uBlink.value = Math.sin(this.blinkV * Math.PI)

    if (this.custom) {
      this.pivot.rotation.y = this.yaw * 0.5
      this.pivot.position.y = Math.sin(time * 1.4) * 0.03
    }
  }
}

function mergeSimple(gs: THREE.BufferGeometry[]) {
  const out = new THREE.BufferGeometry()
  const names = Object.keys(gs[0].attributes)
  for (const n of names) {
    const item = gs[0].attributes[n].itemSize
    const total = gs.reduce((a, g) => a + g.attributes[n].array.length, 0)
    const arr = new Float32Array(total)
    let o = 0
    for (const g of gs) { arr.set(g.attributes[n].array as Float32Array, o); o += g.attributes[n].array.length }
    out.setAttribute(n, new THREE.BufferAttribute(arr, item))
  }
  const idx: number[] = []
  let base = 0
  for (const g of gs) { for (const i of g.index!.array) idx.push(i + base); base += g.attributes.position.count }
  out.setIndex(idx)
  return out
}
