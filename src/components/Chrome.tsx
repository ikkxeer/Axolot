import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import PixelSprite from './PixelSprite'
import { coverScreen, revealScreen, toWorld, wipe } from '../lib/wipe'
import { hex, PAL } from '../lib/palette'
import { jumpToChapter } from '../lib/smooth'

export const CHAPTERS = [
  { id: 'inicio', label: 'Inicio', tint: PAL.pink },
  { id: 'conocelo', label: 'Diseño', tint: PAL.lilac },
  { id: 'pixel', label: 'Del 3D al píxel', tint: PAL.butter },
  { id: 'juega', label: 'Pruébalo', tint: PAL.mint },
  { id: 'sabores', label: 'Pieles', tint: PAL.peach },
  { id: 'dia', label: 'Tu jornada', tint: PAL.sky },
  { id: 'ajustes', label: 'Ajustes', tint: PAL.grape },
  { id: 'adopta', label: 'Descarga', tint: PAL.bubble },
]

/** Iconos propios (SVG), dibujados con el mismo trazo que la marca. */
const ICONS: Record<string, React.JSX.Element> = {
  inicio: <path d="M5 13 L16 4 L27 13 V27 H5 Z M12 27 V19 H20 V27" />,
  conocelo: <><rect x="7" y="4" width="18" height="24" rx="3" /><circle cx="16" cy="13" r="4" /><path d="M11 22 H21" /></>,
  pixel: <path d="M6 6 H12 V12 H6 Z M14 6 H20 V12 H14 Z M22 14 H28 V20 H22 Z M6 20 H12 V26 H6 Z M14 14 H20 V20 H14 Z" />,
  juega: <><rect x="4" y="10" width="24" height="14" rx="7" /><path d="M10 14 V20 M7 17 H13" /><circle cx="21" cy="15" r="1.5" /><circle cx="24" cy="18.5" r="1.5" /></>,
  sabores: <><path d="M9 14 A7 7 0 0 1 23 14 Z" /><path d="M9 14 L16 28 L23 14" /></>,
  dia: <><circle cx="16" cy="16" r="11" /><path d="M16 9 V16 L21 19" /></>,
  ajustes: <><path d="M5 10 H27 M5 22 H27" /><circle cx="12" cy="10" r="3" /><circle cx="21" cy="22" r="3" /></>,
  adopta: <path d="M16 27 C6 20 4 14 8 9 C11 6 15 7 16 11 C17 7 21 6 24 9 C28 14 26 20 16 27 Z" />,
}

/** Salto entre capítulos: burbujas que cubren, salto escondido y estallido. */
export function goTo(id: string, x: number, y: number) {
  const at = toWorld(x, y)
  wipe.color = hex(PAL.night)
  coverScreen(at, 0.95).eventCallback('onComplete', () => {
    jumpToChapter(id)
    requestAnimationFrame(() => revealScreen(at, 1.2))
  })
}

/** Navegación superior: cápsula flotante con logotipo, capítulos clave y descarga. */
export function MenuBar() {
  const links = CHAPTERS.filter((c) => ['conocelo', 'juega', 'sabores', 'ajustes'].includes(c.id))
  const go = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); goTo(id, e.clientX, e.clientY) }
  return (
    <header className="menubar">
      <a className="mb-brand" href="#inicio" onClick={go('inicio')}>
        <PixelSprite className="mb-sprite" fps={6} />
        <b>Axolot</b>
      </a>
      <nav className="mb-menus" aria-label="Secciones">
        {links.map((l) => <a key={l.id} href={`#${l.id}`} onClick={go(l.id)}>{l.label}</a>)}
      </nav>
      <div className="mb-right">
        <span className="mb-chapter" aria-live="polite"><span data-chapter-label>Inicio</span></span>
        <a className="mb-cta" href="#adopta" onClick={go('adopta')}>Descargar</a>
      </div>
      <span className="mb-progress" aria-hidden="true"><b data-progress /></span>
    </header>
  )
}

/** Dock: los capítulos son "apps". Ampliación magnética al pasar el ratón. */
export function Dock() {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches) return
    const dock = ref.current!
    const items = [...dock.querySelectorAll<HTMLElement>('.dock-item')]
    const BASE = 40, MAX = 58, REACH = 140
    // ampliación real (tamaño, no escala): los vecinos se apartan y la barra crece con ellos
    const move = (e: PointerEvent) => {
      items.forEach((it) => {
        const r = it.getBoundingClientRect()
        const d = Math.abs(e.clientX - (r.left + r.width / 2))
        const f = Math.cos(Math.min(d / REACH, 1) * Math.PI / 2)
        const size = BASE + (MAX - BASE) * f * f
        gsap.to(it, { width: size, height: size, duration: 0.22, ease: 'power3.out', overwrite: 'auto' })
      })
    }
    const leave = () => gsap.to(items, { width: BASE, height: BASE, duration: 0.45, ease: 'power3.out', overwrite: 'auto' })
    dock.addEventListener('pointermove', move)
    dock.addEventListener('pointerleave', leave)
    return () => { dock.removeEventListener('pointermove', move); dock.removeEventListener('pointerleave', leave) }
  }, [])
  return (
    <nav ref={ref} className="dock" aria-label="Capítulos">
      {CHAPTERS.map((c, i) => (
        <a key={c.id} href={`#${c.id}`} className="dock-item" data-dock={i} style={{ ['--tint' as string]: c.tint }}
          onClick={(e) => { e.preventDefault(); goTo(c.id, e.clientX, e.clientY) }} aria-label={c.label}>
          <svg viewBox="0 0 32 32" aria-hidden="true">{ICONS[c.id]}</svg>
          <span className="dock-tip pixel">{c.label}</span>
        </a>
      ))}
    </nav>
  )
}
