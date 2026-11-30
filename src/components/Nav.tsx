import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import PixelSprite from './PixelSprite'
import { EASE } from '../lib/eases'
import { coverScreen, revealScreen, toWorld, wipe } from '../three/transition'
import { hex, PAL } from '../lib/palette'
import { jumpToChapter, lockScroll } from '../lib/smooth'

export const CHAPTERS = [
  { id: 'inicio', label: 'Hola' },
  { id: 'manifiesto', label: 'Manifiesto' },
  { id: 'anatomia', label: 'Anatomía' },
  { id: 'pixel', label: 'Píxel' },
  { id: 'escritorio', label: 'Escritorio' },
  { id: 'pieles', label: 'Pieles' },
  { id: 'rituales', label: 'Rituales' },
  { id: 'descarga', label: 'Descarga' },
]

/** Barra superior y menú. Abrir el menú o saltar de capítulo es una transición de tinta. */
export default function Nav() {
  const [open, setOpen] = useState(false)
  const busy = useRef(false)
  const menu = useRef<HTMLDivElement>(null)
  const items = () => menu.current!.querySelectorAll<HTMLElement>('[data-mi]')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) toggle() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const toggle = (e?: React.MouseEvent) => {
    if (busy.current) return
    busy.current = true
    const at: [number, number] = e ? toWorld(e.clientX, e.clientY) : [1.4, 0.9]
    wipe.color = hex(PAL.ink)
    if (!open) {
      setOpen(true)
      lockScroll(true)
      gsap.set(items(), { yPercent: 110 })
      coverScreen(at, 1.05).eventCallback('onComplete', () => {
        menu.current!.classList.add('on')
        gsap.to(items(), { yPercent: 0, duration: 1.1, ease: EASE.silk, stagger: 0.05, onComplete: () => { busy.current = false } })
      })
    } else {
      gsap.to(items(), { yPercent: -110, duration: 0.55, ease: EASE.ink, stagger: 0.025 })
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
    const at = toWorld(e.clientX, e.clientY)
    busy.current = true
    const run = () => {
      menu.current!.classList.remove('on')
      lockScroll(false)
      jumpToChapter(id)
      setOpen(false)
      requestAnimationFrame(() => revealScreen(at, 1.5).eventCallback('onComplete', () => { busy.current = false; Object.assign(wipe, { cover: 0, reveal: 0, active: false }) }))
    }
    if (open) {
      gsap.to(items(), { yPercent: -110, duration: 0.5, ease: EASE.ink, stagger: 0.02 })
      gsap.delayedCall(0.45, run)
    } else {
      wipe.color = hex(PAL.ink)
      coverScreen(at, 1.0).eventCallback('onComplete', run)
    }
  }

  return (
    <>
      <header className={`nav${open ? ' is-open' : ''}`}>
        <a className="nav-brand" href="#inicio" onClick={(e) => go('inicio', e)} data-cursor="link">
          <PixelSprite className="nav-sprite" fps={6} />
          <span>Axolot</span>
        </a>
        <div className="nav-chapter mono" aria-live="polite">
          <span data-chapter-num>01</span><span className="nav-sep">/ 08</span>
          <span className="nav-chapter-mask"><span data-chapter-label>Hola</span></span>
        </div>
        <div className="nav-right">
          <a className="nav-get mono" href="#descarga" onClick={(e) => go('descarga', e)} data-cursor="link">Descargar</a>
          <button className="nav-menu" onClick={toggle} data-cursor="link" aria-expanded={open} aria-label={open ? 'Cerrar menú' : 'Abrir menú'}>
            <span className="mono">{open ? 'Cerrar' : 'Menú'}</span>
            <span className="nav-burger"><i /><i /></span>
          </button>
        </div>
        <span className="nav-progress"><b data-progress /></span>
      </header>
      <div ref={menu} className="menu" aria-hidden={!open}>
        <nav className="menu-list">
          {CHAPTERS.map((c, i) => (
            <a key={c.id} className="menu-item" href={`#${c.id}`} onClick={(e) => go(c.id, e)} data-cursor="link" tabIndex={open ? 0 : -1}>
              <span className="menu-clip"><span data-mi className="menu-row"><small className="mono">0{i + 1}</small><span className="menu-label">{c.label}</span></span></span>
            </a>
          ))}
        </nav>
        <aside className="menu-aside">
          <span className="menu-clip"><span data-mi className="mono">Mascota de escritorio · v1.0</span></span>
          <span className="menu-clip"><span data-mi className="menu-note">Un ajolote que nada por tu pantalla, come a sus horas y duerme cuando tú paras.</span></span>
        </aside>
      </div>
    </>
  )
}
