import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Draggable } from 'gsap/Draggable'
import PixelSprite from '../components/PixelSprite'
import Pond from '../components/Pond'
import { SKINS, PAL } from '../lib/palette'
import { scene } from '../three/state'
import { circleTransition } from '../lib/viewTransition'

gsap.registerPlugin(Draggable)

/** Titular dividido en letras (para la entrada animada de la portada). */
function Letters({ text }: { text: string }) {
  return (
    <span className="jelly" aria-label={text}>
      {text.split('').map((c, i) => <span key={i} className="jl" aria-hidden="true">{c === ' ' ? ' ' : c}</span>)}
    </span>
  )
}

/** Cambia de piel con una View Transition circular desde el clic. */
export function setSkinFrom(i: number, e: React.MouseEvent) {
  circleTransition(() => { scene.skinPos = i }, e.clientX, e.clientY)
}

// ───────────────────────── 01 · INICIO ─────────────────────────
function Hero() {
  const win = useRef<HTMLDivElement>(null)
  const sec = useRef<HTMLElement>(null)
  const [skin, setSkin] = useState(0)
  useEffect(() => {
    scene.followEl = win.current
    const d = Draggable.create(win.current, { type: 'x,y', bounds: sec.current, handle: '.win-bar', zIndexBoost: false,
      onPress: () => document.documentElement.classList.add('dragging'),
      onRelease: () => document.documentElement.classList.remove('dragging'),
    })
    return () => { d.forEach((x) => x.kill()); scene.followEl = null }
  }, [])
  return (
    <section id="inicio" ref={sec} className="hero" data-chapter data-bg="cream">
      <div className="hero-copy">
        <p className="pill" data-intro><i />Versión 1.0 · gratis para macOS, Windows y Linux</p>
        <h1 className="hero-title">
          <span className="ht-line" data-hero-line><Letters text="Tu escritorio," /></span>
          <span className="ht-line" data-hero-line><Letters text="con " /><span className="ht-accent"><Letters text="compañía." /></span></span>
        </h1>
        <p className="hero-lede" data-intro>Axolot es una mascota de escritorio que vive en una esquina de tu pantalla. Te recuerda hacer pausas, celebra tus avances y nunca se interpone en tu trabajo.</p>
        <div className="hero-ctas" data-intro>
          <a href="#adopta" className="btn btn-jelly" data-goto="adopta">Descargar gratis</a>
          <a href="#juega" className="btn btn-ghost" data-goto="juega">Ver cómo funciona</a>
        </div>
        <ul className="hero-avail" data-intro><li>Ligera</li><li>Sin anuncios</li><li>Sin cuentas</li><li>Funciona sin conexión</li></ul>
      </div>

      <div ref={win} className="win hero-win" data-intro>
        <div className="win-bar">
          <span className="win-dots"><i /><i /><i /></span>
          <span className="win-title">Axolot</span>
          <span className="win-hint">Arrastra la ventana</span>
        </div>
        <div className="win-body" />
        <div className="win-status">
          <span className="win-state"><b />Axo · nadando</span>
          <span className="win-skins" role="group" aria-label="Piel">
            {SKINS.map((s, i) => (
              <button key={s.id} aria-label={`Piel ${s.name}`} aria-pressed={skin === i} style={{ background: s.body }}
                onClick={(e) => { setSkin(i); setSkinFrom(i, e) }} />
            ))}
          </span>
        </div>
      </div>
      <p className="hero-scroll" data-intro>Desliza para conocerlo</p>
    </section>
  )
}

// ───────────────────────── 02 · DISEÑO ─────────────────────────
const SPOTS = [
  { key: 'gills', n: '01', t: 'Branquias', p: 'Seis branquias plumosas que respiran con calma y reaccionan cuando acercas el cursor.' },
  { key: 'eye', n: '02', t: 'Mirada', p: 'Sigue el puntero por la pantalla y parpadea con naturalidad, sin bucles evidentes.' },
  { key: 'smile', n: '03', t: 'Expresiones', p: 'Cinco gestos sutiles que cambian según lo que ocurre en tu escritorio.' },
  { key: 'tail', n: '04', t: 'Movimiento', p: 'Aleta translúcida y nado procedural: nunca repite exactamente el mismo gesto.' },
]

function Meet() {
  return (
    <section id="conocelo" className="meet" data-chapter data-bg="lilac">
      <div className="meet-head">
        <p className="pill"><i />Diseño</p>
        <h2 className="h2" data-split="lines">Pensado <span className="hl">al detalle.</span></h2>
      </div>
      <div className="holo-wrap">
        <div className="spec">
          <div className="spec-head">
            <span>Ficha técnica</span>
            <PixelSprite className="spec-sprite" fps={8} />
          </div>
          <dl className="spec-grid">
            <div><dt>Modelo</dt><dd>3D</dd><span>en tiempo real</span></div>
            <div><dt>Sprite</dt><dd>46×26</dd><span>pixel art</span></div>
            <div><dt>Expresiones</dt><dd>5</dd><span>gestos sutiles</span></div>
            <div><dt>Pieles</dt><dd>4</dd><span>variantes</span></div>
          </dl>
          <p className="spec-foot"><i />Animación procedural · nunca en bucle</p>
        </div>
      </div>
      <p className="meet-count"><span data-spot-count>01</span> / 04</p>
      <svg className="spot-lines" aria-hidden="true"><g data-spot-svg /></svg>
      <ol className="spots">
        {SPOTS.map((s) => (
          <li key={s.key} className="spot" data-spot={s.key}>
            <i className="spot-dot" />
            <div className="spot-card">
              <span className="mask"><span className="spot-n" data-sl>{s.n}</span></span>
              <span className="mask"><span className="spot-t" data-sl>{s.t}</span></span>
              <span className="mask"><span className="spot-p" data-sl>{s.p}</span></span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

// ───────────────────────── 03 · DEL 3D AL PÍXEL ─────────────────────────
function Pixel() {
  return (
    <section id="pixel" className="pixelsec is-dark" data-chapter data-bg="night">
      <div className="scanlines" data-scan aria-hidden="true" />
      <p className="pill"><i />Del 3D al píxel</p>
      <h2 className="px-title">
        <span className="px-a">Modelado <span className="hl">en 3D.</span></span>
        <span className="px-b">Vive en <span className="px-pix">píxeles.</span></span>
      </h2>
      <div className="px-panel win">
        <div className="win-bar"><span className="win-dots"><i /><i /><i /></span><span className="win-title">Resolución</span></div>
        <div className="px-panel-body">
          <b data-res>100%</b>
          <div className="px-slider"><i data-knob /></div>
          <p>Cada fotograma del sprite que verás en tu escritorio se genera a partir de este modelo.</p>
        </div>
      </div>
    </section>
  )
}

// ───────────────────────── 04 · PRUÉBALO ─────────────────────────
function Play() {
  return (
    <section id="juega" className="play" data-chapter data-bg="mint">
      <div className="play-copy">
        <p className="pill"><i />Pruébalo</p>
        <h2 className="h2" data-split="lines">Una demo <span className="hl">real,</span><br />aquí mismo.</h2>
        <p className="lede" data-split="lines">Dale de comer, interactúa con él o ponlo a descansar. Su estado se actualiza en tiempo real, igual que en la aplicación.</p>
      </div>
      <div className="play-device" data-rise><Pond /></div>
    </section>
  )
}

// ───────────────────────── 05 · PIELES ─────────────────────────
function Flavors() {
  return (
    <section id="sabores" className="flavors" data-chapter data-bg="pink" data-bg-out="mint">
      <div className="flavors-head">
        <p className="pill"><i />Pieles</p>
        <p className="flavors-count"><span data-skin-count>01</span> / 04</p>
      </div>
      <div className="flavors-track" data-skins-track>
        {SKINS.map((s) => (
          <article key={s.id} className="flavor" style={{ ['--c' as string]: s.gill, ['--b' as string]: s.body }}>
            <p className="flavor-kicker">{s.flavor} · {s.latin}</p>
            <h3 className="flavor-name">{s.name}</h3>
            <div className="facts">
              <p className="facts-title">Detalles</p>
              {s.facts.map(([k, v]) => (
                <div key={k} className="facts-row"><span>{k}</span><b>{v}</b></div>
              ))}
              <p className="facts-note">{s.note}</p>
              <span className="swatches">{[s.body, s.belly, s.gill].map((c) => <i key={c} style={{ background: c }} />)}</span>
            </div>
          </article>
        ))}
      </div>
      <div className="flavors-progress"><b data-skins-bar /></div>
    </section>
  )
}

// ───────────────────────── 06 · TU JORNADA ─────────────────────────
const NOTES = [
  { h: '09:00', app: 'Axolot', t: 'Buenos días', p: 'Axo ya está en su rincón. Que tengas una buena jornada.', c: PAL.peach },
  { h: '11:30', app: 'Pausas', t: 'Momento de estirarse', p: 'Llevas 90 minutos seguidos. Una pausa breve ayuda a mantener la concentración.', c: PAL.pink },
  { h: '14:00', app: 'Concentración', t: 'Modo concentración activo', p: 'Axo se queda quieto y en silencio hasta que termines.', c: PAL.lilac },
  { h: '17:45', app: 'Progreso', t: 'Objetivo diario cumplido', p: 'Has respetado tus pausas de hoy. Axo lo celebra contigo.', c: PAL.butter },
  { h: '20:00', app: 'Axolot', t: 'Fin de la jornada', p: 'Axo se va a dormir. Tu escritorio, también.', c: PAL.sky },
]

function Day() {
  return (
    <section id="dia" className="day" data-chapter data-bg="cream">
      <div className="day-head">
        <p className="pill"><i />Tu jornada</p>
        <h2 className="h2" data-split="lines">Presente, <span className="hl">nunca</span><br />invasivo.</h2>
        <p className="lede" data-split="lines">Axolot solo avisa cuando importa, y tú decides cuántos avisos recibir. El resto del tiempo, simplemente te acompaña.</p>
      </div>
      <div className="notes" data-notes>
        {NOTES.map((n, i) => (
          <div key={i} className="note" style={{ ['--c' as string]: n.c }}>
            <span className="note-icon"><PixelSprite fps={6} /></span>
            <div className="note-body">
              <p className="note-meta"><span>{n.app}</span><span>{n.h}</span></p>
              <p className="note-t">{n.t}</p>
              <p className="note-p">{n.p}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

// ───────────────────────── 07 · AJUSTES ─────────────────────────
function Settings() {
  const [s, set] = useState({ look: true, party: false, turbo: false, night: false })
  const flip = (k: keyof typeof s, e: React.MouseEvent) => {
    const v = !s[k]
    if (k === 'night') {
      circleTransition(() => {
        set((o) => ({ ...o, night: v }))
        scene.night = v ? 1 : 0
        document.documentElement.dataset.theme = v ? 'night' : ''
      }, e.clientX, e.clientY, 900)
      return
    }
    set((o) => ({ ...o, [k]: v }))
    if (k === 'look') scene.lookAtCursor = v
    if (k === 'party') { gsap.to(scene, { party: v ? 1 : 0, duration: 0.6 }); if (v) scene.poke++ }
    if (k === 'turbo') { gsap.to(scene, { turbo: v ? 1 : 0, duration: 0.8 }); if (v) scene.poke++ }
  }
  const rows: { k: keyof typeof s; t: string; p: string }[] = [
    { k: 'look', t: 'Seguir el cursor', p: 'Gira la cabeza hacia tu puntero.' },
    { k: 'party', t: 'Animaciones expresivas', p: 'Branquias y gestos más visibles.' },
    { k: 'turbo', t: 'Nado activo', p: 'Más movimiento cuando la pantalla está libre.' },
    { k: 'night', t: 'Modo oscuro', p: 'Interfaz tenue para trabajar de noche.' },
  ]
  return (
    <section id="ajustes" className="settings" data-chapter data-bg="sky">
      <div className="settings-head">
        <p className="pill"><i />Ajustes</p>
        <h2 className="h2" data-split="lines">Se adapta<br /><span className="hl">a ti.</span></h2>
        <p className="lede" data-split="lines">Estos controles funcionan de verdad: cámbialos y observa cómo responde el ajolote de esta página.</p>
      </div>
      <div className="win settings-win" data-rise>
        <div className="win-bar"><span className="win-dots"><i /><i /><i /></span><span className="win-title">Preferencias</span></div>
        <ul className="toggles">
          {rows.map((r) => (
            <li key={r.k}>
              <div><b>{r.t}</b><span>{r.p}</span></div>
              <button className="switch" role="switch" aria-checked={s[r.k]} aria-label={r.t} onClick={(e) => flip(r.k, e)}><i /></button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

// ───────────────────────── 08 · DESCARGA ─────────────────────────
function Adopt() {
  const [os, setOs] = useState('macOS')
  const press = (e: React.MouseEvent) => {
    e.preventDefault()
    scene.poke++
    gsap.fromTo(e.currentTarget, { scale: 0.97 }, { scale: 1, duration: 0.6, ease: 'power3.out' })
  }
  return (
    <section id="adopta" className="adopt is-dark" data-chapter data-bg="night">
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track" data-marquee>
          {Array.from({ length: 6 }).map((_, i) => <span key={i}>Gratis <i>✦</i> Sin anuncios <i>✦</i> Sin cuentas <i>✦</i> macOS · Windows · Linux <i>✦</i> </span>)}
        </div>
      </div>
      <div className="adopt-inner">
        <h2 className="h2 adopt-title" data-split="lines">Dale <span className="hl">compañía</span><br />a tu escritorio.</h2>
        <div className="adopt-box">
          <div className="os-chips" role="radiogroup" aria-label="Sistema operativo">
            {['macOS', 'Windows', 'Linux'].map((o) => (
              <button key={o} role="radio" aria-checked={os === o} onClick={() => setOs(o)} className="chip">{o}</button>
            ))}
          </div>
          <a href="#adopta" className="btn btn-mega" onClick={press}>Descargar para {os}</a>
          <p className="adopt-small">Versión 1.0 · Gratis · Sin anuncios ni cuentas</p>
        </div>
      </div>
      <footer className="foot">
        <p className="foot-word" aria-hidden="true">axolot</p>
        <div className="foot-row">
          <span>© 2026 Axolot</span>
          <span>Diseñado con cuidado, píxel a píxel.</span>
        </div>
      </footer>
    </section>
  )
}

export default function Sections() {
  return (
    <main>
      <Hero />
      <Meet />
      <Pixel />
      <Play />
      <Flavors />
      <Day />
      <Settings />
      <Adopt />
    </main>
  )
}
