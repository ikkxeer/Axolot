import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import PixelSprite from './PixelSprite'
import { EASE } from '../lib/eases'
import { revealScreen, wipe } from '../three/transition'
import { hex, PAL } from '../lib/palette'

/** Carga: el sprite cruza la línea mientras se genera la malla 3D; luego la tinta se retira. */
export default function Loader({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)
  const walker = useRef<HTMLDivElement>(null)
  const st = useRef({ v: 0 })
  const done = useRef(false)

  const paint = () => {
    const v = st.current.v
    if (num.current) num.current.textContent = String(Math.round(v)).padStart(3, '0')
    if (walker.current) walker.current.style.transform = `translateX(${v}%)`
  }

  useEffect(() => {
    wipe.color = hex(PAL.ink)
    const tw = gsap.to(st.current, { v: 86, duration: 3, ease: 'power2.out', onUpdate: paint })
    return () => { tw.kill() }
  }, [])

  useEffect(() => {
    if (!ready || done.current) return
    done.current = true
    gsap.killTweensOf(st.current)
    gsap.timeline()
      .to(st.current, { v: 100, duration: 0.6, ease: 'power1.out', onUpdate: paint })
      .to('.loader [data-out]', { yPercent: -120, duration: 0.8, ease: EASE.ink, stagger: 0.05 }, '+=0.2')
      .to('.loader-track', { scaleX: 0, transformOrigin: 'right', duration: 0.6, ease: EASE.ink }, '<')
      .add(() => {
        Object.assign(wipe, { cover: 1, reveal: 0, active: true })
        if (root.current) root.current.style.display = 'none'
        revealScreen([0.0, -0.2], 2.0)
        onDone()
      })
  }, [ready, onDone])

  return (
    <div ref={root} className="loader" role="status" aria-label="Cargando">
      <div className="loader-top mono"><span className="mask"><span data-out>Ambystoma mexicanum</span></span><span className="mask"><span data-out>Generando malla · <span ref={num}>000</span></span></span></div>
      <p className="loader-word"><span className="mask"><span data-out>Axolot</span></span></p>
      <div className="loader-track">
        <div className="loader-walker-wrap"><div ref={walker} className="loader-walker"><PixelSprite className="loader-sprite" /></div></div>
      </div>
    </div>
  )
}
