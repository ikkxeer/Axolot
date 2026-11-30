import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { buildGills, GILL_TIP } from './gills'
import { BODY_CENTER_X } from './sdf'
import { makeMaterials, makeUniforms, type AxoUniforms } from './materials'
import { getMesh, putMesh } from '../../lib/meshCache'

export interface SkinColors { body: string; belly: string; gill: string; spots: number }

// Cierre de ojos, apertura de boca, curvatura de las comisuras y anchura de boca.
const expressions = {
  smile: new THREE.Vector4(0, 1, 0, 1),
  happy: new THREE.Vector4(0.96, 0.68, 0.048, 0.94),
  surprised: new THREE.Vector4(0, 1.28, -0.018, 0.37),
  sleepy: new THREE.Vector4(0.95, 0.085, -0.012, 0.84),
  puzzled: new THREE.Vector4(0.89, 0.095, -0.060, 0.77),
}

type Expression = keyof typeof expressions

/** Puntos de interés en espacio del modelo (para etiquetas HTML ancladas al 3D). */
export const ANCHORS = {
  gills: GILL_TIP.clone(),
  eye: new THREE.Vector3(0.93, 0.14, 0.30),
  smile: new THREE.Vector3(1, -0.11, 0.10),
  tail: new THREE.Vector3(-1.29, 0.31, 0.14),
  hand: new THREE.Vector3(0.56, -0.43, 0.56),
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

  private expression: Expression = 'smile'

  setExpression(name: string) {
    this.expression = Object.hasOwn(expressions, name) ? name as Expression : 'smile'
  }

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
    this.mats.gill.sheenColor.copy(this.U.uGill.value)
    this.mats.body.sheenColor.copy(this.U.uBelly.value)
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const res = coarse ? 0.0145 : 0.0106
    const key = `${__MESH_VERSION__}-${res}`
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let data = await getMesh<any>(key)
    const cached = !!data
    if (!data) {
      data = await new Promise<any>((resolve, reject) => {
        const w = new Worker(new URL('./build.worker.ts', import.meta.url), { type: 'module' })
        w.onmessage = (e) => { resolve(e.data); w.terminate() }
        w.onerror = (e) => { reject(e); w.terminate() }
        w.postMessage({ res })
      })
      putMesh(key, data)
    }

    // cuerpo
    const bg = new THREE.BufferGeometry()
    bg.setAttribute('position', new THREE.BufferAttribute(data.body.position, 3))
    bg.setAttribute('normal', new THREE.BufferAttribute(data.body.normal, 3))
    bg.setAttribute('aMask', new THREE.BufferAttribute(data.body.mask, 4))
    bg.setAttribute('aAnim', new THREE.BufferAttribute(data.body.anim, 4))
    bg.setAttribute('aPivot', new THREE.BufferAttribute(data.body.pivot, 3))
    bg.setAttribute('aLeg2', new THREE.BufferAttribute(data.body.leg2, 4))
    bg.setAttribute('aLeg3', new THREE.BufferAttribute(data.body.leg3, 4))
    bg.setIndex(new THREE.BufferAttribute(data.body.index, 1))
    bg.computeBoundingSphere()
    const body = new THREE.Mesh(bg, mats.body)
    body.renderOrder = 1

    // aletas membranosas
    const fg = new THREE.BufferGeometry()
    const fn = data.fin.position.length / 3
    fg.setAttribute('position', new THREE.BufferAttribute(data.fin.position, 3))
    fg.setAttribute('aFin', new THREE.BufferAttribute(data.fin.fin, 2))
    fg.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(fn * 4), 4))
    fg.setIndex(new THREE.BufferAttribute(data.fin.index, 1))
    fg.computeVertexNormals()
    const fin = new THREE.Mesh(fg, mats.fin)
    fin.renderOrder = 3

    // branquias
    const gills = new THREE.Mesh(buildGills(), mats.gill)
    gills.renderOrder = 2

    // ojos
    const { x: ex, y: ey, z: ez, yaw } = data.eye
    const eyes: THREE.BufferGeometry[] = []
    for (const s of [1, -1]) {
      const g = new THREE.SphereGeometry(1, 28, 20)
      g.scale(0.070, 0.106, 0.102)
      g.rotateY(-s * yaw)
      g.translate(ex, ey, ez * s)
      const n = g.attributes.position.count
      g.setAttribute('aCenter', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [ex, ey, ez * s][i % 3]), 3))
      g.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4))
      eyes.push(g)
    }
    const eyeMesh = new THREE.Mesh(mergeSimple(eyes), mats.eye)
    ANCHORS.eye.set(ex, ey + 0.05, ez)

    body.customDepthMaterial = mats.bodyDepth
    gills.customDepthMaterial = mats.gillDepth
    eyeMesh.customDepthMaterial = mats.eyeDepth
    for (const mesh of [body, gills, eyeMesh]) {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
    for (const m of [body, fin, gills, eyeMesh]) { m.frustumCulled = false; this.pivot.add(m) }
    this.pivot.position.x = BODY_CENTER_X
    if (import.meta.env.DEV) console.info(`[axolotl] malla ${cached ? "desde caché" : `generada en ${Math.round(data.ms)} ms`} · ${data.body.position.length / 3} vértices`)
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

  /** Recorta todas las piezas (y sus sombras) con planos en espacio mundo. */
  setClip(planes: THREE.Plane[]) {
    this.pivot.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      for (const mat of [m.material, m.customDepthMaterial].flat()) if (mat) (mat as THREE.Material).clippingPlanes = planes
    })
  }

  setSkin(c: SkinColors) {
    if (this.mats) {
      this.mats.gill.sheenColor.set(c.gill)
      this.mats.body.sheenColor.set(c.belly)
    }
    this.U.uBody.value.set(c.body)
    this.U.uBelly.value.set(c.belly)
    this.U.uGill.value.set(c.gill)
    this.U.uSpots.value = c.spots
  }

  private yawPrev = 0
  private headVel = 0
  private bend = 0
  private gulpT = 4
  private gulpV = 0
  private curious = { x: 0, y: 0, tx: 0, ty: 0, t: 0 }

  /**
   * dt en segundos. look: dirección del cursor (-1..1, o null si no hay cursor).
   * energy: nado 0..1. flare: branquias abiertas 0..1. turnRate: giro del cuerpo (rad/s).
   */
  update(dt: number, time: number, look: { x: number; y: number } | null, energy: number, flare: number, turnRate = 0) {
    const U = this.U
    const M = THREE.MathUtils
    U.uExpression.value.lerp(expressions[this.expression], 1 - Math.exp(-14 * dt))
    U.uTime.value = time
    this.swimPhase += dt * (2.6 + energy * 4.2)
    U.uSwimPhase.value = this.swimPhase
    U.uSwim.value = 0.62 + energy * 0.95
    U.uPaddle.value = 0.52 + energy * 0.55
    U.uTuck.value += (M.smoothstep(energy, 0.55, 0.92) - U.uTuck.value) * (1 - Math.pow(0.04, dt))

    // curiosidad: sin cursor, mira a su alrededor con más soltura
    const c = this.curious
    c.t -= dt
    if (c.t < 0) { c.tx = (Math.random() - 0.5) * 1.5; c.ty = (Math.random() - 0.5) * 0.9; c.t = 1.4 + Math.random() * 2.6 }
    c.x += (c.tx - c.x) * (1 - Math.pow(0.12, dt))
    c.y += (c.ty - c.y) * (1 - Math.pow(0.12, dt))
    const lx = look ? M.clamp(look.x, -1, 1) : c.x
    const ly = look ? M.clamp(look.y, -1, 1) : c.y

    const k = 1 - Math.pow(0.005, dt)
    this.yaw += (lx * 0.50 - this.yaw) * k
    this.pitch += (ly * 0.26 - this.pitch) * k
    U.uHeadYaw.value = this.yaw
    U.uHeadPitch.value = this.pitch
    U.uHeadRoll.value = Math.sin(time * 0.85) * 0.08 + Math.sin(time * 2.1) * 0.035 - this.yaw * 0.18
    const hv = (this.yaw - this.yawPrev) / Math.max(dt, 1e-3)
    this.yawPrev = this.yaw
    this.headVel += (hv - this.headVel) * (1 - Math.pow(0.02, dt))
    U.uHeadVel.value = M.clamp(this.headVel, -2.4, 2.4)
    U.uEyeLook.value.set(lx * 0.65, ly * 0.65)

    // el cuerpo se curva de forma orgánica hacia donde gira y mira
    this.bend += (M.clamp(turnRate * 0.85 - this.yaw * 0.62, -1.15, 1.15) - this.bend) * (1 - Math.pow(0.025, dt))
    U.uBend.value = this.bend

    U.uGillFlare.value += (flare - U.uGillFlare.value) * (1 - Math.pow(0.02, dt))
    U.uBreath.value = 1

    // bocanada ocasional
    this.gulpT -= dt
    if (this.gulpT < 0) { this.gulpV = 1; this.gulpT = 4 + Math.random() * 6 }
    this.gulpV = Math.max(0, this.gulpV - dt * 1.6)
    U.uGulp.value = Math.sin(this.gulpV * Math.PI) ** 2

    // parpadeo (a veces doble)
    this.blinkT -= dt
    if (this.blinkT < 0) { this.blinkV = 1; this.blinkT = Math.random() < 0.2 ? 0.25 : 2.5 + Math.random() * 4 }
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
