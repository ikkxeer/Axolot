import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { Renderer, Program, Mesh, Triangle } from 'ogl'
import vert from './shaders/fullscreen.vert.glsl?raw'
import frag from './shaders/scene.frag.glsl?raw'
import { scene, applySkin } from './state'

/**
 * Lienzo único a pantalla completa: papel de acuarela + tinta + ajolote 3D (raymarching).
 * Todo se calcula en la GPU en un solo pase de fragment shader.
 */
export default function SceneCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const coarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760
    const baseDpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : 1.6)

    let renderer: Renderer
    try {
      renderer = new Renderer({ canvas, dpr: baseDpr, alpha: false, antialias: false, webgl: 2, powerPreference: 'high-performance' })
    } catch {
      document.documentElement.classList.add('no-gl')
      return
    }
    const gl = renderer.gl
    if (!gl || !renderer.isWebgl2) {
      document.documentElement.classList.add('no-gl')
      return
    }

    const program = new Program(gl, {
      vertex: vert,
      fragment: frag,
      uniforms: {
        uRes: { value: [1, 1] },
        uTime: { value: 0 },
        uDpr: { value: baseDpr },
        uColA: { value: scene.colA },
        uColB: { value: scene.colB },
        uInk: { value: 0 },
        uOrigin: { value: scene.origin },
        uBody: { value: scene.body },
        uBelly: { value: scene.belly },
        uGill: { value: scene.gill },
        uObj: { value: [0, 0, 1, 1] },
        uRot: { value: [0, 0, 0] },
        uReveal: { value: 0 },
        uSteps: { value: coarse ? 42 : 64 },
        uPixel: { value: 0 },
        uMouse: { value: [0, 0] },
        uMouseVel: { value: 0 },
      },
    })
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program })

    let scale = 1
    const resize = () => {
      const dpr = baseDpr * scale
      renderer.dpr = dpr
      renderer.setSize(window.innerWidth, window.innerHeight)
      program.uniforms.uRes.value = [gl.drawingBufferWidth, gl.drawingBufferHeight]
      program.uniforms.uDpr.value = dpr
      const aspect = window.innerWidth / window.innerHeight
      scene.fit = Math.min(1, Math.max(0.3, aspect / 1.6))
    }
    resize()
    window.addEventListener('resize', resize)

    const onMove = (e: PointerEvent) => {
      const w = window.innerWidth
      const h = window.innerHeight
      scene.mouseTarget = [(e.clientX * 2 - w) / h, -(e.clientY * 2 - h) / h]
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    let time = 0
    let acc = 0
    let frames = 0
    const tick = (_: number, deltaMs: number) => {
      if (document.hidden) return
      const dt = Math.min(deltaMs, 64) / 1000
      time += dt * (scene.reduced ? 0.2 : 1)

      // suavizado del cursor y velocidad (para la distorsión líquida)
      const mx = scene.mouse[0], my = scene.mouse[1]
      const k = 1 - Math.pow(0.0015, dt)
      scene.mouse[0] += (scene.mouseTarget[0] - mx) * k
      scene.mouse[1] += (scene.mouseTarget[1] - my) * k
      const speed = Math.hypot(scene.mouse[0] - mx, scene.mouse[1] - my) / Math.max(dt, 1e-3)
      scene.mouseVel += (Math.min(speed * 0.18, 1) - scene.mouseVel) * (1 - Math.pow(0.02, dt))

      applySkin(scene.skinPos)

      const u = program.uniforms
      const p = scene.pose
      const aspect = window.innerWidth / window.innerHeight
      const portrait = aspect < 1
      const sFit = portrait ? Math.max(0.42, aspect * 0.85) : Math.min(1, Math.max(0.62, 0.5 + aspect * 0.35))
      u.uTime.value = time
      u.uColA.value = scene.colA
      u.uColB.value = scene.colB
      u.uInk.value = scene.ink
      u.uOrigin.value = scene.origin
      u.uBody.value = scene.body
      u.uBelly.value = scene.belly
      u.uGill.value = scene.gill
      u.uObj.value = [
        portrait ? p.x * 0.18 : p.x * scene.fit,
        p.y + Math.sin(time * 1.1) * 0.025 + (portrait ? -0.18 : 0),
        p.scale * sFit,
        p.swim,
      ]
      u.uRot.value = [p.rx + scene.mouse[1] * 0.06, p.ry + scene.spin + scene.spin2 + scene.mouse[0] * 0.12, p.rz]
      u.uReveal.value = scene.reveal
      u.uPixel.value = scene.pixelA * scene.pixelFade
      u.uMouse.value = scene.mouse
      u.uMouseVel.value = scene.mouseVel

      renderer.render({ scene: mesh })

      // resolución dinámica: si la GPU sufre, bajamos píxeles antes de perder fluidez
      acc += deltaMs
      frames++
      if (frames === 40) {
        const avg = acc / frames
        acc = 0
        frames = 0
        if (avg > 26 && scale > 0.5) { scale *= 0.82; resize() }
        else if (avg < 12 && scale < 1) { scale = Math.min(1, scale * 1.1); resize() }
      }
    }
    gsap.ticker.add(tick)

    return () => {
      gsap.ticker.remove(tick)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])

  return <canvas ref={ref} className="gl-scene" aria-hidden="true" />
}
