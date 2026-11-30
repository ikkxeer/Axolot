import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './lib/eases'
import Sections from './sections/Sections'
import { MenuBar, Dock } from './components/Chrome'
import Loader from './components/Loader'
import { initSmooth, lockScroll } from './lib/smooth'
import { initExperience, type Experience } from './lib/experience'
import type { World } from './three/World'
import { scene } from './three/state'

export default function App() {
  const [ready, setReady] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ink = useRef<HTMLCanvasElement>(null)
  const exp = useRef<Experience | null>(null)

  useEffect(() => {
    // La experiencia completa se muestra siempre, aunque el sistema pida menos movimiento
    // (p. ej. Windows con "Efectos de animación" desactivado). Versión reducida: ?reducido
    const reduced = new URLSearchParams(window.location.search).has('reducido')
    document.documentElement.classList.toggle('reduced', reduced)
    scene.reduced = reduced
    history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    lockScroll(true)
    const stopSmooth = initSmooth(reduced)

    // El motor 3D (Three.js) va en un archivo aparte: se descarga en paralelo mientras
    // la página y la pantalla de carga ya están visibles.
    let world: World | null = null
    let unInk = () => {}
    let cancelled = false
    const engine = Promise.all([import('./three/World'), import('./three/transition')]).then(([w, t]) => {
      if (cancelled) return
      unInk = t.mountInkLayer(ink.current!)
      try {
        world = new w.World(canvas.current!)
      } catch {
        document.documentElement.classList.add('no-gl')
      }
    })
    // si cambias de pestaña, Axo te espera; al volver, se alegra
    const title = document.title
    const onVis = () => {
      if (document.hidden) document.title = 'Axo te espera…'
      else {
        document.title = title
        scene.poke++
        scene.lastInput = performance.now()
      }
    }
    document.addEventListener('visibilitychange', onVis)
    ;(async () => {
      await engine.catch(() => document.documentElement.classList.add('no-gl'))
      await document.fonts.ready
      await Promise.all([
        document.fonts.load('italic 400 100px "Instrument Serif"'),
        document.fonts.load('600 20px "Bricolage Grotesque Variable"'),
        document.fonts.load('400 16px "Pixelify Sans Variable"'),
        (world as World | null)?.ready,
      ]).catch(() => {})
      if (cancelled) return
      if (world) exp.current = initExperience(world as World, reduced)
      ScrollTrigger.refresh()
      setTimeout(() => !cancelled && setReady(true), 400)
    })()
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      cancelled = true
      exp.current?.destroy()
      ;(world as World | null)?.destroy()
      unInk()
      stopSmooth()
    }
  }, [])

  const onDone = useCallback(() => {
    lockScroll(false)
    exp.current?.playIntro()
    if (!exp.current) scene.reveal = 1
  }, [])

  return (
    <>
      <canvas ref={canvas} className="gl-scene" aria-hidden="true" />
      <MenuBar />
      <Sections />
      <Dock />
      <canvas ref={ink} className="gl-ink" aria-hidden="true" />
      <Loader ready={ready} onDone={onDone} />
    </>
  )
}
