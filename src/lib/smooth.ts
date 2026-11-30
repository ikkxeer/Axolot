import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export let lenis: Lenis | null = null

/** Scroll inercial (Lenis) acoplado al reloj de GSAP: un solo bucle para todo. */
export function initSmooth(reduced: boolean) {
  if (reduced) return () => {}
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, touchMultiplier: 1.4, smoothWheel: true })
  lenis.on('scroll', ScrollTrigger.update)
  const raf = (t: number) => lenis?.raf(t * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(raf)
    lenis?.destroy()
    lenis = null
  }
}

/** Salta a un capítulo (también si está "pinned"), usando las posiciones de ScrollTrigger. */
export function jumpToChapter(id: string, immediate = true) {
  const st = ScrollTrigger.getById('at-' + id)
  if (!st) return
  const y = st.end + window.innerHeight * 0.1
  if (lenis) lenis.scrollTo(y, { immediate, force: true })
  else window.scrollTo(0, y)
}

export function lockScroll(lock: boolean) {
  if (lock) lenis?.stop()
  else lenis?.start()
  document.documentElement.style.overflow = lock ? 'hidden' : ''
}
