import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import PixelSprite from './PixelSprite'
import { EASE } from '../lib/eases'
import { revealScreen, wipe } from '../three/transition'
import { hex, PAL } from '../lib/palette'

const MSGS = ['Calentando el agua', 'Inflando burbujas', 'Peinando branquias', 'Contando lunares', 'Casi listo']

/** Arranque del "sistema": barra de golosina, sprite caminando y estallido de burbujas. */
export default function Loader({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)
  const msg = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLElement>(null)
  const st = useRef({ v: 0 })
  const done = useRef(false)

  const paint = () => {
    const v = st.current.v
    if (num.current) num.current.textContent = `${Math.round(v)}%`
    if (bar.current) bar.current.style.setProperty('--p', String(v / 100))
    if (msg.current) msg.current.textContent = MSGS[Math.min(MSGS.length - 1, Math.floor(v / 21))] + '…'
  }

  useEffect(() => {
    wipe.color = hex(PAL.bubble)
    gsap.from('.boot-logo .bl', { yPercent: 120, scale: 0.6, duration: 1.1, ease: 'elastic.out(1, 0.5)', stagger: 0.06 })
    const tw = gsap.to(st.current, { v: 88, duration: 3, ease: 'power2.out', onUpdate: paint })
    return () => { tw.kill() }
  }, [])

  useEffect(() => {
    if (!ready || done.current) return
    done.current = true
    gsap.killTweensOf(st.current)
    gsap.timeline()
      .to(st.current, { v: 100, duration: 0.5, ease: 'power1.out', onUpdate: paint })
      .to('.boot-logo .bl', { yPercent: -130, duration: 0.6, ease: EASE.ink, stagger: 0.035 }, '+=0.15')
      .to('.boot-bar, .boot-meta', { scale: 0.6, autoAlpha: 0, duration: 0.4, ease: EASE.ink }, '<')
      .add(() => {
        Object.assign(wipe, { cover: 1, reveal: 0, active: true })
        if (root.current) root.current.style.display = 'none'
        revealScreen([0, 0], 1.6)
        onDone()
      })
  }, [ready, onDone])

  return (
    <div ref={root} className="boot" role="status" aria-label="Cargando">
      <h1 className="boot-logo" aria-label="Axolot OS">
        {'Axolot'.split('').map((c, i) => <span key={i} className="bl">{c}</span>)}
        <span className="bl boot-os">OS</span>
      </h1>
      <div className="boot-bar" ref={bar as React.RefObject<HTMLDivElement>}>
        <i />
        <div className="boot-walker"><PixelSprite className="boot-sprite" /></div>
      </div>
      <p className="boot-meta pixel"><span ref={msg}>Calentando el agua…</span> <span ref={num}>0%</span></p>
    </div>
  )
}
