import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { EASE } from '../lib/eases'
import { revealScreen, wipe } from '../gl/transition'
import { hex, PAL } from '../lib/palette'

/**
 * Pantalla de carga: empieza cubierta de tinta ciruela y la mancha se retira dejando
 * ver el papel. El contador sube mientras se preparan las fuentes y los shaders.
 */
export default function Loader({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)
  const state = useRef({ v: 0 })
  const finished = useRef(false)

  useEffect(() => {
    wipe.color = hex(PAL.plum)
    const tween = gsap.to(state.current, {
      v: 88, duration: 2.2, ease: 'power2.out',
      onUpdate: () => { if (num.current) num.current.textContent = String(Math.round(state.current.v)).padStart(3, '0') },
    })
    return () => { tween.kill() }
  }, [])

  useEffect(() => {
    if (!ready || finished.current) return
    finished.current = true
    gsap.killTweensOf(state.current)
    const tl = gsap.timeline()
    tl.to(state.current, {
      v: 100, duration: 0.7, ease: 'power1.out',
      onUpdate: () => { if (num.current) num.current.textContent = String(Math.round(state.current.v)).padStart(3, '0') },
    })
      .to('.loader-word, .loader-meta', { yPercent: -120, duration: 0.8, ease: EASE.ink, stagger: 0.06 }, '+=0.25')
      .add(() => {
        // el DOM ciruela se sustituye por la tinta del shader, sin salto visible
        wipe.origin = [0.1, -0.2]
        wipe.cover = 1
        wipe.reveal = 0
        wipe.active = true
        if (root.current) root.current.style.display = 'none'
        revealScreen([0.1, -0.15], 2.1)
        onDone()
      })
  }, [ready, onDone])

  return (
    <div ref={root} className="loader" role="status" aria-label="Cargando">
      <div className="loader-inner">
        <span className="loader-mask"><span className="loader-word">Axolot</span></span>
        <span className="loader-mask"><span className="loader-meta pixel">cargando agua <span ref={num}>000</span></span></span>
      </div>
    </div>
  )
}

