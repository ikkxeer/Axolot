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
    const move = (e: PointerEvent) => {
      x(e.clientX); y(e.clientY)
      const t = (e.target as HTMLElement | null)?.closest?.('[data-cursor]') as HTMLElement | null
      const kind = t?.dataset.cursor ?? ''
      if (el.dataset.kind !== kind) {
        el.dataset.kind = kind
        if (label.current) label.current.textContent = LABELS[kind] ?? ''
      }
    }
    document.documentElement.classList.add('has-cursor')
    window.addEventListener('pointermove', move, { passive: true })
    return () => { window.removeEventListener('pointermove', move); document.documentElement.classList.remove('has-cursor') }
  }, [])
  return <div ref={ref} className="cursor" aria-hidden="true"><i /><span ref={label} className="pixel" /></div>
}
