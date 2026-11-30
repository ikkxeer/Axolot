import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './lib/eases'
import Sections from './sections/Sections'
import { MenuBar, Dock } from './components/Chrome'
import Loader from './components/Loader'
import DesktopPet from './components/DesktopPet'
import { initSmooth, lockScroll } from './lib/smooth'
import { initExperience, type Experience } from './lib/experience'
import { World } from './three/World'
import { mountInkLayer } from './three/transition'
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
    const unInk = mountInkLayer(ink.current!)

    let world: World | null = null
    try {
      world = new World(canvas.current!)
    } catch {
      document.documentElement.classList.add('no-gl')
    }
    let cancelled = false
    // si cambias de pestaña, Axo te espera; al volver, se alegra
    const title = document.title
    const onVis = () => {
      if (document.hidden) document.title = 'Axo te espera…'
      else {
        document.title = title
        scene.poke++
        scene.lastInput = performance.now()
        window.dispatchEvent(new CustomEvent('axo:say', { detail: '¡Has vuelto!' }))
      }
    }
    document.addEventListener('visibilitychange', onVis)
    ;(async () => {
      await document.fonts.ready
      await Promise.all([
        document.fonts.load('italic 400 100px "Instrument Serif"'),
        document.fonts.load('600 20px "Bricolage Grotesque Variable"'),
        document.fonts.load('400 16px "Pixelify Sans Variable"'),
        world?.ready,
      ]).catch(() => {})
      if (cancelled) return
      if (world) exp.current = initExperience(world, reduced)
      ScrollTrigger.refresh()
      setTimeout(() => !cancelled && setReady(true), 400)
    })()
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      cancelled = true
      exp.current?.destroy()
      world?.destroy()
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
      <DesktopPet />
      <Dock />
      <canvas ref={ink} className="gl-ink" aria-hidden="true" />
      <Loader ready={ready} onDone={onDone} />
    </>
  )
}
