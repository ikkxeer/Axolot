import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import PixelSprite from './PixelSprite'
import { EASE } from '../lib/eases'
import { coverScreen, revealScreen, toWorld, wipe } from '../gl/transition'
import { hex, PAL } from '../lib/palette'
import { jumpToChapter, lockScroll } from '../lib/smooth'

const LINKS = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'anatomia', label: 'Anatomía' },
  { id: 'pixel', label: 'Píxel' },
  { id: 'escritorio', label: 'Escritorio' },
  { id: 'pieles', label: 'Pieles' },
  { id: 'cuidados', label: 'Cuidados' },
  { id: 'descarga', label: 'Descarga' },
]

/**
 * Barra superior + menú. Abrir el menú y elegir un capítulo son "transiciones de página":
 * la tinta cubre la pantalla, se salta de capítulo a escondidas y la tinta se retira.
 */
export default function Nav() {
  const [open, setOpen] = useState(false)
  const busy = useRef(false)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) toggle() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const items = () => menu.current!.querySelectorAll<HTMLElement>('.menu-item span')

  const toggle = (e?: React.MouseEvent) => {
    if (busy.current) return
    busy.current = true
    const at: [number, number] = e ? toWorld(e.clientX, e.clientY) : [1.2, 0.9]
    wipe.color = hex(PAL.plum)
    if (!open) {
      setOpen(true)
      lockScroll(true)
      gsap.set(items(), { yPercent: 115 })
      coverScreen(at, 1.1).eventCallback('onComplete', () => {
        menu.current!.classList.add('on')
        gsap.to(items(), { yPercent: 0, duration: 1.1, ease: EASE.silk, stagger: 0.06, onComplete: () => { busy.current = false } })
      })
    } else {
      gsap.to(items(), { yPercent: -115, duration: 0.6, ease: EASE.ink, stagger: 0.03 })
      gsap.delayedCall(0.45, () => {
        menu.current!.classList.remove('on')
        revealScreen(at, 1.2)
        setOpen(false)
        lockScroll(false)
        busy.current = false
      })
    }
  }

  const go = (id: string, e: React.MouseEvent) => {
    e.preventDefault()
    if (busy.current) return
    busy.current = true
    const at = toWorld(e.clientX, e.clientY)
    gsap.to(items(), { yPercent: -115, duration: 0.55, ease: EASE.ink, stagger: 0.025 })
    gsap.delayedCall(0.5, () => {
      menu.current!.classList.remove('on')
      lockScroll(false)
      jumpToChapter(id, true)       // el salto ocurre bajo la tinta
      setOpen(false)
      requestAnimationFrame(() => {
        revealScreen(at, 1.5).eventCallback('onComplete', () => {
          wipe.cover = 0; wipe.reveal = 0; wipe.active = false
          busy.current = false
        })
      })
    })
  }

  return (
    <>
      <header className={`nav${open ? ' is-open' : ''}`}>
        <a className="nav-brand" href="#inicio" data-cursor="link" onClick={(e) => go('inicio', e)}>
          <PixelSprite skin={0} className="nav-sprite" fps={6} />
          <span>Axolot</span>
        </a>
        <div className="nav-chapter pixel" aria-live="polite">
          <span data-chapter-num>01</span>
          <span className="nav-chapter-mask"><span data-chapter-label>Hola</span></span>
        </div>
        <button className="nav-menu" onClick={toggle} data-cursor="link" aria-expanded={open}>
          <span className="nav-menu-text">{open ? 'Cerrar' : 'Menú'}</span>
          <i /><i />
        </button>
        <span className="nav-progress"><b data-progress /></span>
      </header>
      <div ref={menu} className="menu" aria-hidden={!open}>
        <nav>
          {LINKS.map((l, i) => (
            <a key={l.id} className="menu-item" href={`#${l.id}`} onClick={(e) => go(l.id, e)} data-cursor="link" tabIndex={open ? 0 : -1}>
              <small className="pixel">0{i + 1}</small>
              <span>{l.label}</span>
            </a>
          ))}
        </nav>
        <p className="menu-foot pixel">Axolot · mascota de escritorio</p>
      </div>
    </>
  )
}
