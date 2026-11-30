import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Renderer, Program, Mesh, Triangle, Texture } from 'ogl'
import vert from './shaders/plate.vert.glsl?raw'
import frag from './shaders/plate.frag.glsl?raw'
import { drawPlate } from '../sprite/axolotl'
import { EASE } from '../lib/eases'
import { hex, PAL } from '../lib/palette'
import { scene } from './state'

interface Props {
  variant: 0 | 1 | 2
  className?: string
  label: string
}

/**
 * "Fotografía" editorial: una ilustración generada por código que se revela con una
 * máscara procedural de pigmento y se deforma con el cursor. Cada lámina es un lienzo
 * WebGL propio que solo se renderiza mientras está en pantalla.
 */
export default function PlateCanvas({ variant, className = '', label }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const wrapEl = wrap.current!
    const canvas = cv.current!
    let renderer: Renderer
    try {
      renderer = new Renderer({ canvas, dpr: Math.min(window.devicePixelRatio || 1, 1.5), alpha: true, premultipliedAlpha: true, antialias: false, webgl: 2 })
    } catch {
      return
    }
    const gl = renderer.gl
    if (!gl || !renderer.isWebgl2) return
    gl.clearColor(0, 0, 0, 0)

    let program: Program | null = null
    let mesh: Mesh | null = null
    const art = document.createElement('canvas')
    const st = { reveal: scene.reduced ? 1 : 0, hover: 0, mx: 0.5, my: 0.5, tx: 0.5, ty: 0.5 }
    let visible = false
    let t = 0

    const build = () => {
      drawPlate(art, variant)
      const texture = new Texture(gl, { image: art, flipY: false, generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR })
      program = new Program(gl, {
        vertex: vert,
        fragment: frag,
        transparent: true,
        depthTest: false,
        uniforms: {
          uTex: { value: texture },
          uRes: { value: [1, 1] },
          uTime: { value: 0 },
          uReveal: { value: st.reveal },
          uHover: { value: 0 },
          uMouse: { value: [0.5, 0.5] },
          uPaper: { value: hex(PAL.cream) },
        },
      })
      program.blendFunc = { src: gl.ONE, dst: gl.ONE_MINUS_SRC_ALPHA }
      mesh = new Mesh(gl, { geometry: new Triangle(gl), program })
    }

    const resize = () => {
      const r = wrapEl.getBoundingClientRect()
      renderer.setSize(Math.max(1, r.width), Math.max(1, r.height))
      if (program) program.uniforms.uRes.value = [gl.drawingBufferWidth, gl.drawingBufferHeight]
    }

    let ro: ResizeObserver | null = null
    const draw = (_: number, dtMs: number) => {
      if (!visible || !program || !mesh) return
      t += dtMs / 1000
      st.mx += (st.tx - st.mx) * 0.12
      st.my += (st.ty - st.my) * 0.12
      const u = program.uniforms
      u.uTime.value = t
      u.uReveal.value = st.reveal
      u.uHover.value = st.hover
      u.uMouse.value = [st.mx, st.my]
      renderer.render({ scene: mesh })
    }

    // Se construye cuando las fuentes están listas (el sello de la lámina usa Silkscreen)
    let alive = true
    document.fonts.load('600 22px "Silkscreen"').finally(() => {
      if (!alive) return
      build()
      resize()
      ro = new ResizeObserver(resize)
      ro.observe(wrapEl)
    })

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }, { rootMargin: '120px' })
    io.observe(wrapEl)

    const reveal = ScrollTrigger.create({
      trigger: wrapEl,
      start: 'top 82%',
      onEnter: () => { if (!scene.reduced) gsap.to(st, { reveal: 1, duration: 2.1, ease: EASE.ink, overwrite: true }) },
      onLeaveBack: () => { if (!scene.reduced) gsap.to(st, { reveal: 0, duration: 0.9, ease: EASE.ink, overwrite: true }) },
    })

    const move = (e: PointerEvent) => {
      const r = wrapEl.getBoundingClientRect()
      st.tx = (e.clientX - r.left) / r.width
      st.ty = (e.clientY - r.top) / r.height
    }
    const enter = () => gsap.to(st, { hover: 1, duration: 0.6, ease: EASE.silk })
    const leave = () => gsap.to(st, { hover: 0, duration: 0.9, ease: EASE.silk })
    wrapEl.addEventListener('pointermove', move)
    wrapEl.addEventListener('pointerenter', enter)
    wrapEl.addEventListener('pointerleave', leave)

    gsap.ticker.add(draw)
    return () => {
      alive = false
      gsap.ticker.remove(draw)
      reveal.kill()
      io.disconnect()
      ro?.disconnect()
      wrapEl.removeEventListener('pointermove', move)
      wrapEl.removeEventListener('pointerenter', enter)
      wrapEl.removeEventListener('pointerleave', leave)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [variant])

  return (
    <div ref={wrap} className={`plate ${className}`} role="img" aria-label={label} data-cursor="plate">
      <canvas ref={cv} />
    </div>
  )
}
