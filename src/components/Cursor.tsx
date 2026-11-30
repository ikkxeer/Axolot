import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'

const LABELS: Record<string, string> = { pet: 'mimo', drag: 'arrastra', card: '¡brilla!' }

/** Cursor de burbuja: punto de mora, anillo elástico y burbujitas que suben al moverlo. */
export default function Cursor() {
  const ref = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches) return
    const el = ref.current!
    const x = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3.out' })
    const y = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3.out' })
    let last = 0, lx = 0, ly = 0
    const move = (e: PointerEvent) => {
      x(e.clientX); y(e.clientY)
      const t = (e.target as HTMLElement | null)?.closest?.('[data-cursor]') as HTMLElement | null
      const kind = t?.dataset.cursor ?? ''
      if (el.dataset.kind !== kind) {
        el.dataset.kind = kind
        if (label.current) label.current.textContent = LABELS[kind] ?? ''
      }
      const now = performance.now()
      const d = Math.hypot(e.clientX - lx, e.clientY - ly)
      if (now - last > 70 && d > 14) {
        last = now; lx = e.clientX; ly = e.clientY
        const b = document.createElement('i')
        b.className = 'trail-bubble'
        const s = 6 + Math.random() * 10
        Object.assign(b.style, { left: e.clientX + 'px', top: e.clientY + 'px', width: s + 'px', height: s + 'px' })
        document.body.appendChild(b)
        gsap.to(b, { y: -40 - Math.random() * 40, x: (Math.random() - 0.5) * 30, scale: 0.2, autoAlpha: 0, duration: 1 + Math.random() * 0.6, ease: 'power1.out', onComplete: () => b.remove() })
      }
    }
    document.documentElement.classList.add('has-cursor')
    window.addEventListener('pointermove', move, { passive: true })
    return () => { window.removeEventListener('pointermove', move); document.documentElement.classList.remove('has-cursor') }
  }, [])
  return <div ref={ref} className="cursor" aria-hidden="true"><i /><span ref={label} className="pixel" /></div>
}
