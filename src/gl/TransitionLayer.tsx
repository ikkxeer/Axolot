import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { Renderer, Program, Mesh, Triangle } from 'ogl'
import vert from './shaders/fullscreen.vert.glsl?raw'
import frag from './shaders/ink.frag.glsl?raw'
import { wipe } from './transition'

/** Segundo lienzo, sobre el contenido: mancha de tinta para las transiciones de "página". */
export default function TransitionLayer() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    let renderer: Renderer
    try {
      renderer = new Renderer({ canvas, dpr: Math.min(window.devicePixelRatio || 1, 1.25), alpha: true, premultipliedAlpha: true, antialias: false, webgl: 2 })
    } catch {
      return
    }
    const gl = renderer.gl
    if (!gl || !renderer.isWebgl2) return
    gl.clearColor(0, 0, 0, 0)
    const program = new Program(gl, {
      vertex: vert,
      fragment: frag,
      transparent: true,
      depthTest: false,
      uniforms: {
        uRes: { value: [1, 1] },
        uTime: { value: 0 },
        uCover: { value: 0 },
        uReveal: { value: 0 },
        uOrigin: { value: [0, 0] },
        uColor: { value: wipe.color },
      },
    })
    program.blendFunc = { src: gl.ONE, dst: gl.ONE_MINUS_SRC_ALPHA }
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program })

    const resize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight)
      program.uniforms.uRes.value = [gl.drawingBufferWidth, gl.drawingBufferHeight]
    }
    resize()
    window.addEventListener('resize', resize)

    let t = 0
    let wasActive = false
    const tick = (_: number, dtMs: number) => {
      if (!wipe.active) {
        if (wasActive) { gl.clear(gl.COLOR_BUFFER_BIT); wasActive = false }
        return
      }
      wasActive = true
      t += dtMs / 1000
      const u = program.uniforms
      u.uTime.value = t
      u.uCover.value = wipe.cover
      u.uReveal.value = wipe.reveal
      u.uOrigin.value = wipe.origin
      u.uColor.value = wipe.color
      renderer.render({ scene: mesh })
    }
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      window.removeEventListener('resize', resize)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])

  return <canvas ref={ref} className="gl-ink" aria-hidden="true" />
}
