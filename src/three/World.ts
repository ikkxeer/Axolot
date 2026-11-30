import * as THREE from 'three'
import { gsap } from 'gsap'
import { lightAxolotl } from './axolotl/lighting'
import { Axolotl, ANCHORS } from './axolotl/Axolotl'
import { BG_FRAG, BUBBLE_FRAG, BUBBLE_VERT, FULL_VERT, PARTICLE_FRAG, PARTICLE_VERT, POST_FRAG } from './shaders'
import { scene } from './state'
import { SKINS } from '../lib/palette'
import { lenis } from '../lib/smooth'

export type AnchorKey = keyof typeof ANCHORS

/**
 * Mundo submarino: fondo pintado (tinta + luz), plancton, burbujas y el ajolote,
 * renderizado a un target MSAA y terminado en un pase de post-proceso propio.
 */
export class World {
  readonly renderer: THREE.WebGLRenderer
  readonly axo = new Axolotl()
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60)
  private scene3 = new THREE.Scene()
  private bgScene = new THREE.Scene()
  private postScene = new THREE.Scene()
  private flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private rt: THREE.WebGLRenderTarget
  private bgMat: THREE.ShaderMaterial
  private postMat: THREE.ShaderMaterial
  private partMat: THREE.ShaderMaterial
  private bubbles: THREE.InstancedMesh
  private bubbleData: Float32Array
  private wakeCount: number
  private wakeData: Float32Array // x, y, z, vy, life, maxLife, r
  private wakeIdx = 0
  private wakeTimer = 0
  private spinV = 0
  private scrollPitch = 0
  private lastSkinIdx = 0
  private trickKind = -1
  private trickT = 0
  private trickDur = 1.15
  private trickBubbleAcc = 0
  private dprBase: number
  private dprScale = 1
  private time = 0
  private boost = 0
  private skinA = new THREE.Color()
  private skinB = new THREE.Color()
  private tmpV = new THREE.Vector3()
  private tmpM = new THREE.Matrix4()
  private tmpQ = new THREE.Quaternion()
  private tmpP = new THREE.Vector3()
  private tmpS = new THREE.Vector3()
  private tmpNdc = new THREE.Vector2()
  private tmpOut = new THREE.Vector3()
  private tmpWp = new THREE.Vector3()
  private tmpCenter = new THREE.Vector3()
  private clipCenter = new THREE.Vector3()
  private clipCorners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  private clipActive = true
  private coarse: boolean
  private environment: THREE.WebGLRenderTarget
  private destroyed = false
  readonly ready: Promise<void>

  constructor(canvas: HTMLCanvasElement) {
    this.coarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760
    this.dprBase = Math.min(window.devicePixelRatio || 1, this.coarse ? 1.35 : 1.65)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(this.dprBase)
    this.renderer.autoClear = false
    this.renderer.localClippingEnabled = true
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: this.coarse ? 2 : 4, type: THREE.HalfFloatType })

    const tri = new THREE.BufferGeometry()
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))

    // ── fondo
    this.bgMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VERT, fragmentShader: BG_FRAG, depthWrite: false, depthTest: false,
      uniforms: {
        uRes: { value: new THREE.Vector2() }, uTime: { value: 0 },
        uColA: { value: new THREE.Vector3() }, uColB: { value: new THREE.Vector3() }, uInk: { value: 0 },
        uOrigin: { value: new THREE.Vector2() }, uMouse: { value: new THREE.Vector2() }, uMouseVel: { value: 0 }, uScroll: { value: 0 }, uNight: { value: 0 },
      },
    })
    const bgMesh = new THREE.Mesh(tri, this.bgMat)
    bgMesh.frustumCulled = false
    this.bgScene.add(bgMesh)

    // ── luz y entorno
    this.environment = lightAxolotl(this.scene3, this.renderer)
    this.scene3.add(this.axo.group)

    // ── plancton / bokeh
    const N = this.coarse ? 180 : 380
    const pg = new THREE.BufferGeometry()
    const pos = new Float32Array(N * 3), seed = new Float32Array(N * 4)
    for (let i = 0; i < N; i++) {
      pos.set([(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, -6 + Math.random() * 10], i * 3)
      seed.set([0.5 + Math.random() * 1.8, 0.03 + Math.random() * 0.12, Math.random() * 6.28, 0.12 + Math.random() * 0.35], i * 4)
    }
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    pg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    this.partMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uTime: { value: 0 }, uDpr: { value: this.dprBase }, uScroll: { value: 0 }, uTint: { value: new THREE.Color('#ffffff') }, uAlpha: { value: 1 } },
    })
    const pts = new THREE.Points(pg, this.partMat)
    pts.frustumCulled = false
    pts.renderOrder = 5
    this.scene3.add(pts)

    // ── burbujas (ambientales + estela de nado del ajolote)
    const B = this.coarse ? 16 : 30
    this.wakeCount = this.coarse ? 8 : 14
    const totalB = B + this.wakeCount
    this.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.ShaderMaterial({
      vertexShader: BUBBLE_VERT, fragmentShader: BUBBLE_FRAG, transparent: true, depthWrite: false, uniforms: { uAlpha: { value: 1 } },
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }), totalB)
    this.bubbleData = new Float32Array(B * 5)
    for (let i = 0; i < B; i++) this.bubbleData.set([(Math.random() - 0.5) * 9, -3 + Math.random() * 5, 0.012 + Math.random() * 0.05, 0.25 + Math.random() * 0.5, Math.random() * 8], i * 5)
    this.wakeData = new Float32Array(this.wakeCount * 7)
    this.bubbles.frustumCulled = false
    this.bubbles.renderOrder = 6
    this.scene3.add(this.bubbles)

    // ── post
    this.postMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VERT, fragmentShader: POST_FRAG, depthWrite: false, depthTest: false,
      uniforms: {
        uScene: { value: this.rt.texture }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 },
        uPixel: { value: 0 }, uDpr: { value: this.dprBase }, uExposure: { value: 0.92 },
      },
    })
    const postMesh = new THREE.Mesh(tri, this.postMat)
    postMesh.frustumCulled = false
    this.postScene.add(postMesh)

    this.resize()
    window.addEventListener('resize', this.resize)
    window.addEventListener('pointermove', this.onMove, { passive: true })
    for (const ev of ['keydown', 'wheel', 'touchstart', 'pointerdown']) window.addEventListener(ev, this.onInput, { passive: true })
    this.axo.ready.then(() => this.axo.setClip(this.clipPlanes))
    window.addEventListener('pointerdown', this.onDown, { passive: true })
    gsap.ticker.add(this.tick)
    this.ready = this.axo.ready
  }

  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight
    const dpr = this.dprBase * this.dprScale
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    const bw = Math.floor(w * dpr), bh = Math.floor(h * dpr)
    this.rt.setSize(bw, bh)
    this.bgMat.uniforms.uRes.value.set(bw, bh)
    this.postMat.uniforms.uRes.value.set(bw, bh)
    this.postMat.uniforms.uDpr.value = dpr
    this.partMat.uniforms.uDpr.value = dpr
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  private onInput = () => { scene.lastInput = performance.now() }

  // ── recorte a la ventana de la portada (el ajolote "vive" dentro hasta que escapa)
  private clipPlanes = [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()]
  private emptyClip: THREE.Plane[] = []
  private updateClip() {
    const needClip = Boolean(scene.followEl && scene.clip > 0.001)
    if (!needClip) {
      if (this.clipActive) {
        this.clipActive = false
        this.axo.setClip(this.emptyClip)
      }
      return
    }
    if (!this.clipActive) {
      this.clipActive = true
      this.axo.setClip(this.clipPlanes)
    }
    const w = window.innerWidth, h = window.innerHeight
    const r = scene.followEl!.getBoundingClientRect()
    const winL = r.left + 1, winT = r.top + 42, winR = r.right - 1, winB = r.bottom - 46
    const k = 1 - scene.clip
    const e = k * k
    const l = winL + (-w - winL) * e
    const t = winT + (-h - winT) * e
    const rr = winR + (w * 2 - winR) * e
    const b = winB + (h * 2 - winB) * e
    const cam = this.camera
    const unproj = (out: THREE.Vector3, x: number, y: number) => out.set((x / w) * 2 - 1, -(y / h) * 2 + 1, 0.5).unproject(cam)
    const c = unproj(this.clipCenter, (l + rr) * 0.5, (t + b) * 0.5)
    const corners = this.clipCorners
    unproj(corners[0], l, t)
    unproj(corners[1], rr, t)
    unproj(corners[2], rr, b)
    unproj(corners[3], l, b)
    for (let i = 0; i < 4; i++) {
      const pl = this.clipPlanes[i].setFromCoplanarPoints(cam.position, corners[i], corners[(i + 1) % 4])
      if (pl.distanceToPoint(c) < 0) pl.negate()
    }
  }

  private onMove = (e: PointerEvent) => {
    const w = window.innerWidth, h = window.innerHeight
    scene.mouseTarget = [(e.clientX * 2 - w) / h, -(e.clientY * 2 - h) / h]
    scene.pointerPx = [e.clientX, e.clientY]
  }

  private onDown = (e: PointerEvent) => {
    const c = this.screenOf(this.axo.group.position)
    if (Math.hypot(c.x - e.clientX, c.y - e.clientY) < window.innerHeight * 0.2 && this.view.hide < 0.5) this.poke(true)
  }

  /** Punto del plano z=0 bajo un píxel de pantalla. */
  screenToWorld(px: number, py: number) {
    this.tmpNdc.set((px / window.innerWidth) * 2 - 1, -(py / window.innerHeight) * 2 + 1)
    this.ray.setFromCamera(this.tmpNdc, this.camera)
    this.ray.ray.intersectPlane(this.plane, this.tmpOut)
    return this.tmpOut
  }

  /** Emite una burbuja de estela cerca de la cola del ajolote. */
  private emitWakeBubble(gx: number, gy: number, gz: number, scale = 1) {
    const o = this.wakeIdx * 7
    this.wakeIdx = (this.wakeIdx + 1) % this.wakeCount
    this.wakeData[o] = gx + (Math.random() - 0.5) * 0.45
    this.wakeData[o + 1] = gy + (Math.random() - 0.5) * 0.28
    this.wakeData[o + 2] = gz + (Math.random() - 0.5) * 0.35
    this.wakeData[o + 3] = 0.45 + Math.random() * 0.65
    this.wakeData[o + 4] = 0.001
    this.wakeData[o + 5] = 1.2 + Math.random() * 1.1
    this.wakeData[o + 6] = (0.018 + Math.random() * 0.036) * scale
  }

  /** Un toque: el ajolote se agita contento y suelta burbujas (con pirueta solo si lo tocas directamente). */
  poke(playful = false) {
    this.boost = 1
    if (playful) this.spinV = 1
    const p = this.axo.group.position
    for (let i = 0; i < (playful ? 4 : 2); i++) this.emitWakeBubble(p.x, p.y, p.z, 1.1)
  }

  screenOf(v: THREE.Vector3) {
    const p = this.tmpV.copy(v).project(this.camera)
    return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight, z: p.z }
  }

  /** Posición en pantalla de un punto anatómico, y si está de cara a la cámara. */
  project(key: AnchorKey) {
    const g = this.axo.pivot
    g.updateWorldMatrix(true, false)
    const wp = this.tmpWp.copy(ANCHORS[key]).applyMatrix4(g.matrixWorld)
    const center = this.tmpCenter.setFromMatrixPosition(g.matrixWorld)
    const front = wp.distanceTo(this.camera.position) < center.distanceTo(this.camera.position) + 0.25
    const s = this.screenOf(wp)
    return { x: s.x, y: s.y, front }
  }

  /** Lanza una coreografía distinta según la piel elegida (voltereta, zigzag, loop, remolino). */
  private startSkinTrick(idx: number) {
    if (scene.reduced || !this.axo.group.visible) return
    this.trickKind = idx % 4
    this.trickT = 0.001
    this.trickDur = idx === 1 ? 1.25 : idx === 3 ? 1.05 : 1.18
    this.trickBubbleAcc = 0
    this.boost = Math.max(this.boost, 0.85)
    const p = this.axo.group.position
    for (let i = 0; i < 4; i++) this.emitWakeBubble(p.x, p.y, p.z, 1.15)
  }

  private applySkin() {
    const p = Math.max(0, Math.min(SKINS.length - 1, scene.skinPos))
    const idx = Math.round(p)
    if (idx !== this.lastSkinIdx) {
      this.lastSkinIdx = idx
      this.startSkinTrick(idx)
    }
    const i = Math.min(SKINS.length - 2, Math.floor(p)), f = p - i
    const a = SKINS[i], b = SKINS[i + 1]
    const U = this.axo.U
    U.uBody.value.lerpColors(this.skinA.set(a.body), this.skinB.set(b.body), f)
    U.uBelly.value.lerpColors(this.skinA.set(a.belly), this.skinB.set(b.belly), f)
    U.uGill.value.lerpColors(this.skinA.set(a.gill), this.skinB.set(b.gill), f)
    U.uSpots.value = a.spots + (b.spots - a.spots) * f
  }

  /** Encuadre que se ve: persigue al de scroll con inercia, nunca salta. */
  private view = { ...scene.pose, orbit: 0, turn: 0, hide: 0 }
  private viewInit = false
  private lastPos = new THREE.Vector3()
  private lastRy = 0
  private vel = { x: 0, y: 0 }
  private follow = new THREE.Vector2()
  private lastPoke = 0
  private surprise = 0
  private sleepK = 0
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)

  private frames = 0
  private acc = 0

  private tick = (_: number, deltaMs: number) => {
    if (this.destroyed || document.hidden) return
    const dt = Math.min(deltaMs, 64) / 1000
    this.time += dt * (scene.reduced ? 0.35 : 1)
    const t = this.time

    // cursor suavizado
    const mx = scene.mouse[0], my = scene.mouse[1]
    const k = 1 - Math.pow(0.0015, dt)
    scene.mouse[0] += (scene.mouseTarget[0] - mx) * k
    scene.mouse[1] += (scene.mouseTarget[1] - my) * k
    const spd = Math.hypot(scene.mouse[0] - mx, scene.mouse[1] - my) / Math.max(dt, 1e-3)
    scene.mouseVel += (Math.min(spd * 0.18, 1) - scene.mouseVel) * (1 - Math.pow(0.02, dt))

    if (scene.poke !== this.lastPoke) { this.lastPoke = scene.poke; this.poke() }

    // cámara y encuadre, amortiguados (muelle exponencial independiente de los fps)
    const V = this.view
    if (!this.viewInit) { Object.assign(V, scene.pose, { orbit: scene.orbit, turn: scene.turn, hide: scene.hide }); this.viewInit = true }
    const kp = 1 - Math.exp(-dt * 5.5)
    for (const key of Object.keys(scene.pose) as (keyof typeof scene.pose)[]) V[key] += (scene.pose[key] - V[key]) * kp
    V.orbit += (scene.orbit - V.orbit) * kp
    V.turn += (scene.turn - V.turn) * kp
    V.hide += (scene.hide - V.hide) * (1 - Math.exp(-dt * 7))
    const P = V
    const w = window.innerWidth, h = window.innerHeight
    const aspect = w / h
    const portrait = aspect < 1
    const distMul = portrait ? Math.max(1, (1.55 / Math.max(aspect, 0.42)) * 0.62) : aspect < 1.3 ? 1.18 : 1
    const az = P.az + V.orbit
    const dist = P.dist * distMul
    this.camera.position.set(Math.sin(az) * Math.cos(P.el) * dist, Math.sin(P.el) * dist, Math.cos(az) * Math.cos(P.el) * dist)
    this.camera.lookAt(0, 0, 0)

    const g = this.axo.group
    const reveal = scene.reveal
    const s = P.s * (portrait ? P.ms : 1) * (0.35 + 0.65 * reveal) * (1 - V.hide)
    g.visible = s > 0.002
    g.scale.setScalar(Math.max(s, 0.0001))
    // nado en figura de ocho suave + inclinación amortiguada con el scroll
    const tx = portrait ? P.x * 0.12 : P.x * (aspect < 1.3 ? 0.7 : 1)
    const ty = (portrait ? P.my : P.y) - (1 - reveal) * 0.9
    const swimAmp = (1 - this.sleepK * 0.75) * (scene.reduced ? 0.35 : 1)
    const wx = (Math.sin(t * 0.55) * 0.15 + Math.sin(t * 1.15 + 1.1) * 0.04) * swimAmp
    const wy = (Math.sin(t * 0.75) * 0.06 + Math.cos(t * 0.42 + 0.4) * 0.03) * swimAmp
    const wz = (Math.cos(t * 0.55) * 0.14 + Math.sin(t * 0.92) * 0.04) * swimAmp
    let fx = tx, fy = ty
    if (scene.followEl && scene.followW > 0.001) {
      const r = scene.followEl.getBoundingClientRect()
      const wp = this.screenToWorld(r.left + r.width / 2, r.top + r.height * 0.54)
      this.follow.x += (wp.x - this.follow.x) * (1 - Math.pow(0.002, dt))
      this.follow.y += (wp.y - this.follow.y) * (1 - Math.pow(0.002, dt))
      fx = THREE.MathUtils.lerp(tx, this.follow.x, scene.followW)
      fy = THREE.MathUtils.lerp(ty, this.follow.y, scene.followW)
    }
    // velocidad calculada sobre la trayectoria (fx, fy), sin acoplar la flotación ni saltos
    const vx = (fx - this.lastPos.x) / Math.max(dt, 1e-3)
    const vy = (fy - this.lastPos.y) / Math.max(dt, 1e-3)
    this.lastPos.set(fx, fy, P.z)
    this.vel.x += (THREE.MathUtils.clamp(vx, -3.5, 3.5) - this.vel.x) * (1 - Math.exp(-dt * 5))
    this.vel.y += (THREE.MathUtils.clamp(vy, -3.5, 3.5) - this.vel.y) * (1 - Math.exp(-dt * 5))
    // pirueta suave al tocarlo directamente + truco característico al cambiar de piel
    this.spinV = Math.max(0, this.spinV - dt * 1.15)
    const spinEase = Math.sin(this.spinV * Math.PI)
    let trX = 0, trY = 0, trZ = 0, trRx = 0, trRy = 0, trRz = 0, trEnergy = 0, trFlare = 0, trTurn = 0
    if (this.trickT > 0) {
      this.trickT += dt / this.trickDur
      if (this.trickT >= 1) {
        this.trickT = 0
        this.trickKind = -1
      } else {
        const u = this.trickT
        const env = Math.sin(u * Math.PI)
        const ep = u * u * (3 - 2 * u)
        if (this.trickKind === 0) {
          // Rosa: voltereta lateral 360° (barrel roll)
          trRx = ep * Math.PI * 2
          trY = env * 0.20
          trZ = env * 0.34
          trEnergy = env * 0.6
          trFlare = env * 0.9
        } else if (this.trickKind === 1) {
          // Dorado: zigzag rápido con inclinación de caza
          const zig = Math.sin(u * Math.PI * 5.0) * env
          const zigVel = Math.cos(u * Math.PI * 5.0) * env
          trX = zig * (portrait ? 0.36 : 0.68)
          trZ = Math.abs(zig) * 0.28
          trRy = zigVel * 0.56
          trRx = -zigVel * 0.42
          trEnergy = env
          trFlare = env * 0.8
          trTurn = zigVel * 3.0
        } else if (this.trickKind === 2) {
          // Lavanda: voltereta frontal 360° (loop-de-loop)
          trRz = -ep * Math.PI * 2
          trY = Math.sin(u * Math.PI * 2) * env * 0.14
          trZ = env * 0.40
          trEnergy = env * 0.72
          trFlare = env
        } else if (this.trickKind === 3) {
          // Menta: remolino rápido 720°
          trRy = ep * Math.PI * 4
          trZ = env * 0.44
          trRx = env * 0.24
          trEnergy = env * 0.85
          trFlare = env
        }
        this.trickBubbleAcc += dt
        if (this.trickBubbleAcc > 0.085) {
          this.trickBubbleAcc = 0
          this.emitWakeBubble(fx + wx + trX, fy + wy + trY, P.z + wz + trZ, Math.min(1.15, s))
        }
      }
    }
    g.position.set(fx + wx + trX, fy + wy + trY, P.z + wz + trZ)
    const rawScroll = lenis ? THREE.MathUtils.clamp(lenis.velocity * 0.006, -0.22, 0.22) : 0
    this.scrollPitch += (rawScroll - this.scrollPitch) * (1 - Math.exp(-dt * 4.5))
    const ry = P.ry + V.turn + Math.sin(t * 0.55) * 0.14 + Math.sin(t * 1.15) * 0.05 + this.vel.x * 0.16 + spinEase * 0.45 + trRy
    g.rotation.set(
      P.rx + Math.sin(t * 0.75) * 0.04 - this.vel.x * 0.14 + spinEase * Math.PI * 0.16 + trRx,
      ry,
      P.rz + Math.sin(t * 0.75) * 0.03 + this.vel.y * 0.14 - this.scrollPitch - this.vel.x * 0.05 + trRz,
    )
    const turnRate = (ry - this.lastRy) / Math.max(dt, 1e-3) + trTurn
    this.lastRy = ry

    // el ajolote mira al cursor y abre las branquias si te acercas
    const c = this.screenOf(g.position)
    const near = Math.hypot(c.x - scene.pointerPx[0], c.y - scene.pointerPx[1]) < h * 0.24 ? 1 : 0
    this.boost = Math.max(0, this.boost - dt * 0.65)
    let look: { x: number; y: number } | null = { x: (scene.pointerPx[0] - c.x) / (w * 0.5), y: -(scene.pointerPx[1] - c.y) / (h * 0.5) }
    if (scene.pointerPx[0] < 0 || !scene.lookAtCursor) look = null
    // el giro del cuerpo invierte el sentido aparente: corrige según hacia dónde mira el hocico
    const facing = Math.cos(g.rotation.y + az)
    if (look) look.x *= facing >= 0 ? 1 : -1
    this.axo.U.uPortrait.value = P.portrait
    // reacciones: alegría al tocarlo, sorpresa con scroll rápido, sueño por inactividad
    const v = lenis ? Math.abs(lenis.velocity) : 0
    if (v > 0.5) scene.lastInput = performance.now()
    scene.scrollSpeed += (v - scene.scrollSpeed) * (1 - Math.pow(0.01, dt))
    if (v > 42 && this.surprise <= 0) { this.surprise = 1.1; this.boost = Math.max(this.boost, 0.6) }
    this.surprise = Math.max(0, this.surprise - dt)
    const idle = (performance.now() - scene.lastInput) / 1000
    const asleep = idle > 15 && scene.hide < 0.5
    this.sleepK += ((asleep ? 1 : 0) - this.sleepK) * (1 - Math.pow(0.2, dt))
    this.axo.setExpression((this.boost > 0.48 || this.trickT > 0) && this.surprise <= 0 ? 'happy' : this.surprise > 0 ? 'surprised' : asleep ? 'sleepy' : 'smile')
    this.applySkin()
    const moveSpeed = Math.hypot(this.vel.x, this.vel.y)
    const scrollEnergy = Math.min(0.65, scene.scrollSpeed * 0.025)
    const swimEnergy = Math.min(1, P.energy + this.boost * 0.9 + scene.turbo * 0.65 + Math.min(0.55, moveSpeed * 0.35) + scrollEnergy + trEnergy) * (1 - this.sleepK * 0.85)
    this.axo.update(dt, t, this.sleepK > 0.5 ? null : look, swimEnergy, Math.max(near * 0.85 * (1 - this.sleepK), this.boost, scene.party, this.surprise * 0.9, trFlare), THREE.MathUtils.clamp(turnRate, -3.5, 3.5))
    this.updateClip()

    // emite estela de burbujas cuando el ajolote nada con energía o con scroll
    if (g.visible && (swimEnergy > 0.45 || moveSpeed > 0.35)) {
      this.wakeTimer -= dt * (1 + swimEnergy * 2.5)
      if (this.wakeTimer <= 0) {
        this.wakeTimer = 0.22 + Math.random() * 0.2
        this.emitWakeBubble(g.position.x, g.position.y - 0.08, g.position.z - 0.1, Math.min(1.1, s))
      }
    }

    // capas
    const bu = this.bgMat.uniforms
    bu.uTime.value = t
    bu.uColA.value.set(...scene.colA)
    bu.uColB.value.set(...scene.colB)
    bu.uInk.value = scene.ink
    bu.uOrigin.value.set(...scene.origin)
    bu.uMouse.value.set(...scene.mouse)
    bu.uMouseVel.value = scene.mouseVel
    bu.uScroll.value = scene.scroll
    bu.uNight.value = scene.night
    this.partMat.uniforms.uTime.value = t
    this.partMat.uniforms.uScroll.value = scene.scroll
    ;(this.partMat.uniforms.uTint.value as THREE.Color).setRGB(...scene.colB)
    // en fondos oscuros, plancton y burbujas casi desaparecen (no deben parecer polvo)
    const bgA = scene.colA[0] + scene.colA[1] + scene.colA[2], bgB = scene.colB[0] + scene.colB[1] + scene.colB[2]
    const lum = THREE.MathUtils.lerp(bgA, bgB, scene.ink) / 3 * (1 - scene.night * 0.8)
    const air = THREE.MathUtils.smoothstep(lum, 0.2, 0.8)
    this.partMat.uniforms.uAlpha.value = 0.03 + 0.6 * air
    ;(this.bubbles.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 0.04 + 0.9 * air

    const m = this.tmpM
    const q = this.tmpQ
    const bp = this.tmpP
    const bs = this.tmpS
    const ambientCount = this.bubbleData.length / 5
    for (let i = 0; i < ambientCount; i++) {
      const o = i * 5
      const bx = this.bubbleData[o], by = this.bubbleData[o + 1], r = this.bubbleData[o + 2], sp = this.bubbleData[o + 3], ph = this.bubbleData[o + 4]
      const y = ((by + 4 + t * sp + scene.scroll * 0.6) % 8) - 4
      bp.set(bx + Math.sin(t * 2 + ph) * 0.06, y, -1.5 + Math.cos(ph) * 2)
      bs.set(r, r * (1 + Math.sin(t * 6 + ph) * 0.06), r)
      m.compose(bp, q, bs)
      this.bubbles.setMatrixAt(i, m)
    }
    for (let i = 0; i < this.wakeCount; i++) {
      const o = i * 7
      const life = this.wakeData[o + 4]
      const maxLife = this.wakeData[o + 5]
      if (life <= 0 || life >= maxLife) {
        this.wakeData[o + 4] = 0
        bp.set(0, -99, 0)
        bs.set(0.0001, 0.0001, 0.0001)
      } else {
        const nl = life + dt
        this.wakeData[o + 4] = nl
        this.wakeData[o + 1] += this.wakeData[o + 3] * dt
        const p = nl / maxLife
        const fade = Math.sin(p * Math.PI)
        const r = this.wakeData[o + 6] * fade
        bp.set(this.wakeData[o] + Math.sin(t * 4.5 + i * 2.1) * 0.04, this.wakeData[o + 1], this.wakeData[o + 2])
        bs.set(r, r * (1 + Math.sin(t * 8 + i) * 0.08), r)
      }
      m.compose(bp, q, bs)
      this.bubbles.setMatrixAt(ambientCount + i, m)
    }
    this.bubbles.instanceMatrix.needsUpdate = true

    const pu = this.postMat.uniforms
    pu.uTime.value = t
    pu.uPixel.value = scene.pixelA * scene.pixelFade

    const r = this.renderer
    r.setRenderTarget(this.rt)
    r.clear()
    r.render(this.bgScene, this.flatCam)
    r.render(this.scene3, this.camera)
    r.setRenderTarget(null)
    r.render(this.postScene, this.flatCam)

    // resolución dinámica
    this.acc += deltaMs
    if (++this.frames === 45) {
      const avg = this.acc / this.frames
      this.acc = 0
      this.frames = 0
      if (avg > 24 && this.dprScale > 0.55) { this.dprScale *= 0.85; this.resize() }
      else if (avg < 13 && this.dprScale < 1) { this.dprScale = Math.min(1, this.dprScale * 1.08); this.resize() }
    }
  }

  destroy() {
    this.destroyed = true
    gsap.ticker.remove(this.tick)
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('pointermove', this.onMove)
    window.removeEventListener('pointerdown', this.onDown)
    for (const ev of ['keydown', 'wheel', 'touchstart', 'pointerdown']) window.removeEventListener(ev, this.onInput)
    this.scene3.traverse(object => {
      if (object instanceof THREE.DirectionalLight && object.castShadow) object.shadow.dispose()
    })
    this.environment.dispose()
    this.renderer.dispose()
  }
}
