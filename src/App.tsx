import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './lib/eases'
import SceneCanvas from './gl/SceneCanvas'
import TransitionLayer from './gl/TransitionLayer'
import Sections from './sections/Sections'
import Nav from './components/Nav'
import Loader from './components/Loader'
import Cursor from './components/Cursor'
import { initSmooth, lockScroll } from './lib/smooth'
import { initExperience, type Experience } from './lib/experience'
import { scene } from './gl/state'

export default function App() {
  const [ready, setReady] = useState(false)
  const exp = useRef<Experience | null>(null)
  const reduced = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    document.documentElement.classList.toggle('reduced', reduced.current)
    scene.reduced = reduced.current
    window.scrollTo(0, 0)
    history.scrollRestoration = 'manual'
    lockScroll(true)
    const stopSmooth = initSmooth(reduced.current)
    let cancelled = false
    ;(async () => {
      await document.fonts.ready
      await Promise.all([document.fonts.load('600 22px "Silkscreen"'), document.fonts.load('400 100px "Fraunces Variable"')]).catch(() => {})
      if (cancelled) return
      exp.current = initExperience(reduced.current)
      ScrollTrigger.refresh()
      setTimeout(() => !cancelled && setReady(true), 900)
    })()
    return () => {
      cancelled = true
      exp.current?.destroy()
      stopSmooth()
    }
  }, [])

  const onDone = useCallback(() => {
    lockScroll(false)
    exp.current?.playIntro()
  }, [])

  return (
    <>
      <SceneCanvas />
      <Nav />
      <Sections />
      <TransitionLayer />
      <Loader ready={ready} onDone={onDone} />
      <Cursor />
    </>
  )
}
