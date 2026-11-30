import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Draggable } from 'gsap/Draggable'
import PixelSprite from '../components/PixelSprite'
import Pond from '../components/Pond'
import { SKINS, PAL } from '../lib/palette'
import { scene } from '../three/state'
import { circleTransition } from '../lib/viewTransition'

gsap.registerPlugin(Draggable)

/** Texto "gelatina": cada letra rebota al pasar el ratón. */
function Jelly({ text, className = '' }: { text: string; className?: string }) {
  const wobble = (e: React.PointerEvent<HTMLSpanElement>) => {
    gsap.fromTo(e.currentTarget, { scaleY: 0.72, scaleX: 1.22, y: 6 }, { scaleY: 1, scaleX: 1, y: 0, duration: 0.9, ease: 'elastic.out(1.2, 0.3)', overwrite: true })
  }
  return (
    <span className={`jelly ${className}`} aria-label={text}>
      {text.split('').map((c, i) => (
        <span key={i} className="jl" aria-hidden="true" onPointerEnter={wobble}>{c === ' ' ? ' ' : c}</span>
      ))}
    </span>
  )
}

/** Cambia de piel con una View Transition circular desde el clic. */
export function setSkinFrom(i: number, e: React.MouseEvent) {
  circleTransition(() => {
    scene.skinPos = i
    document.documentElement.style.setProperty('--skin', SKINS[i].gill)
    document.documentElement.style.setProperty('--skin-soft', SKINS[i].body)
  }, e.clientX, e.clientY)
}

// ───────────────────────── 01 · ESCRITORIO ─────────────────────────
function Hero() {
  const win = useRef<HTMLDivElement>(null)
  const sec = useRef<HTMLElement>(null)
  const [skin, setSkin] = useState(0)
  const [whine, setWhine] = useState(false)
  useEffect(() => {
    scene.followEl = win.current
    const d = Draggable.create(win.current, { type: 'x,y', bounds: sec.current, handle: '.win-bar', inertia: false, zIndexBoost: false,
      onPress: () => { document.documentElement.classList.add('dragging') },
      onRelease: () => { document.documentElement.classList.remove('dragging') },
    })
    const icons = Draggable.create(sec.current!.querySelectorAll('.desk-icon, .sticky'), { bounds: sec.current, zIndexBoost: false })
    return () => { d.forEach((x) => x.kill()); icons.forEach((x) => x.kill()); scene.followEl = null }
  }, [])
  const nope = () => {
    setWhine(true)
    gsap.fromTo(win.current, { rotate: -2 }, { rotate: 0, duration: 0.8, ease: 'elastic.out(1.5, 0.25)' })
    setTimeout(() => setWhine(false), 1800)
  }
  return (
    <section id="inicio" ref={sec} className="hero" data-chapter data-bg="pink">
      <div className="hero-copy">
        <p className="pill pixel" data-intro><i />Mascota de escritorio · gratis</p>
        <h1 className="hero-title">
          <span className="ht-line" data-hero-line><Jelly text="Un ajolote" /></span>
          <span className="ht-line ht-pink" data-hero-line><Jelly text="vive en tu" /></span>
          <span className="ht-line" data-hero-line><Jelly text="escritorio" /></span>
        </h1>
        <p className="hero-lede" data-intro>Axo nada por tu pantalla, come a sus horas, se echa la siesta cuando paras y te mira cuando pasas. Pixel art por fuera, puro mimo por dentro.</p>
        <div className="hero-ctas" data-intro>
          <a href="#adopta" className="btn btn-jelly" data-cursor="link" data-goto="adopta">Adoptar a Axo</a>
          <a href="#conocelo" className="btn btn-ghost" data-cursor="link" data-goto="conocelo">Conócelo ↓</a>
        </div>
      </div>

      <div ref={win} className="win hero-win" data-intro>
        <div className="win-bar" data-cursor="drag">
          <span className="win-dots"><button aria-label="Cerrar" onClick={nope} /><i /><i /></span>
          <span className="pixel">axo.exe</span>
          <span className="pixel win-hint">arrástrame</span>
        </div>
        <div className="win-body">
          {whine && <p className="win-whine pixel">¡no me cierres! ;(</p>}
        </div>
        <div className="win-status pixel">
          <span>♥ 98% feliz</span>
          <span className="win-skins">
            {SKINS.map((s, i) => (
              <button key={s.id} aria-label={`Piel ${s.name}`} aria-pressed={skin === i} style={{ background: s.body }} data-cursor="link"
                onClick={(e) => { setSkin(i); setSkinFrom(i, e) }} />
            ))}
          </span>
        </div>
      </div>

      <div className="desk-icon di-1" data-cursor="drag" data-intro><span className="di-img di-food" /><span className="pixel">comida.exe</span></div>
      <div className="desk-icon di-2" data-cursor="drag" data-intro><span className="di-img di-heart" /><span className="pixel">mimos.app</span></div>
      <div className="desk-icon di-3" data-cursor="drag" data-intro><span className="di-img di-zz" /><span className="pixel">siesta.zzz</span></div>
      <div className="sticky" data-cursor="drag" data-intro>
        <b>¡Hola! Soy Axo</b>
        <span>Acerca el cursor y verás cómo te miro. Si me tocas, me pongo contento.</span>
      </div>
    </section>
  )
}

// ───────────────────────── 02 · CONÓCELO ─────────────────────────
const SPOTS = [
  { key: 'gills', n: '01', t: 'Branquias de chicle', p: 'Seis plumas que bailan solas y se abren cuando algo le hace ilusión.' },
  { key: 'eye', n: '02', t: 'Ojos de canica', p: 'Te siguen por toda la pantalla. Parpadean, a veces dos veces seguidas.' },
  { key: 'smile', n: '03', t: 'Sonrisa de serie', p: 'Viene así de fábrica. Ni un lunes por la mañana consigue borrarla.' },
  { key: 'tail', n: '04', t: 'Cola de gelatina', p: 'Una aleta translúcida que ondula más cuanto más contento está.' },
]

function HoloCard() {
  const ref = useRef<HTMLDivElement>(null)
  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height
    gsap.to(ref.current, { rotateY: (px - 0.5) * 22, rotateX: -(py - 0.5) * 18, duration: 0.5, ease: 'power3.out' })
    ref.current!.style.setProperty('--mx', `${px * 100}%`)
    ref.current!.style.setProperty('--my', `${py * 100}%`)
  }
  const leave = () => gsap.to(ref.current, { rotateY: 0, rotateX: 0, duration: 1.2, ease: 'elastic.out(1, 0.4)' })
  return (
    <div className="holo-wrap" onPointerMove={move} onPointerLeave={leave}>
      <div ref={ref} className="holo" data-cursor="card">
        <div className="holo-head"><span className="pixel">Nº 001</span><b>AXO</b><span className="pixel holo-hp">PV 999</span></div>
        <div className="holo-art"><PixelSprite className="holo-sprite" /></div>
        <div className="holo-types pixel"><span>Agua</span><span>Mimos</span></div>
        <dl className="holo-stats">
          <div><dt>Ataque</dt><dd>Ternura · 999</dd></div>
          <div><dt>Defensa</dt><dd>Siesta profunda</dd></div>
          <div><dt>Especial</dt><dd>Mirada de canica</dd></div>
        </dl>
        <p className="holo-foot pixel">Edición escritorio · ✦ holo</p>
      </div>
    </div>
  )
}

function Meet() {
  return (
    <section id="conocelo" className="meet" data-chapter data-bg="lilac">
      <div className="meet-head">
        <p className="pill pixel"><i />02 · Conócelo</p>
        <h2 className="h2" data-split="lines">Pequeño, rosa<br />y <span className="hl">legendario</span></h2>
      </div>
      <HoloCard />
      <p className="meet-count pixel"><span data-spot-count>01</span>/04</p>
      <svg className="spot-lines" aria-hidden="true"><g data-spot-svg /></svg>
      <ol className="spots">
        {SPOTS.map((s) => (
          <li key={s.key} className="spot" data-spot={s.key}>
            <i className="spot-dot" />
            <div className="spot-card">
              <span className="mask"><span className="spot-n pixel" data-sl>{s.n}</span></span>
              <span className="mask"><span className="spot-t" data-sl>{s.t}</span></span>
              <span className="mask"><span className="spot-p" data-sl>{s.p}</span></span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

// ───────────────────────── 03 · MODO 8-BIT ─────────────────────────
function Pixel() {
  return (
    <section id="pixel" className="pixelsec" data-chapter data-bg="butter">
      <div className="scanlines" data-scan aria-hidden="true" />
      <p className="pill pixel"><i />03 · Modo 8-bit</p>
      <h2 className="px-title pixel">
        <span className="px-a">Nace en 3D.</span>
        <span className="px-b">Vive en píxeles.</span>
      </h2>
      <div className="px-panel win">
        <div className="win-bar"><span className="win-dots"><i /><i /><i /></span><span className="pixel">resolución.cfg</span></div>
        <div className="px-panel-body">
          <b className="pixel" data-res>100%</b>
          <div className="px-slider"><i data-knob /></div>
          <p>Cada fotograma del sprite que verás en tu escritorio sale de este modelo, píxel a píxel.</p>
        </div>
      </div>
    </section>
  )
}

// ───────────────────────── 04 · JUEGA ─────────────────────────
function Play() {
  return (
    <section id="juega" className="play" data-chapter data-bg="mint">
      <div className="play-copy">
        <p className="pill pixel"><i />04 · Juega</p>
        <h2 className="h2" data-split="lines">Cuídalo.<br /><span className="hl">Él te cuida</span> a ti.</h2>
        <p className="lede" data-split="lines">Esta es la app de verdad, en miniatura. Dale de comer, hazle mimos o apágale la luz: sus corazones cambian en tiempo real.</p>
        <ul className="play-keys pixel"><li><kbd>A</kbd> Comer</li><li><kbd>B</kbd> Mimo</li><li><kbd>C</kbd> Dormir</li></ul>
      </div>
      <div className="play-device" data-rise><Pond /></div>
    </section>
  )
}

// ───────────────────────── 05 · SABORES ─────────────────────────
function Flavors() {
  return (
    <section id="sabores" className="flavors" data-chapter data-bg="pink" data-bg-out="mint">
      <div className="flavors-head">
        <p className="pill pixel"><i />05 · Sabores</p>
        <p className="pixel"><span data-skin-count>01</span>/04</p>
      </div>
      <div className="flavors-track" data-skins-track>
        {SKINS.map((s, i) => (
          <article key={s.id} className="flavor" style={{ ['--c' as string]: s.gill, ['--b' as string]: s.body }}>
            <span className="flavor-stripes" aria-hidden="true" />
            <p className="flavor-kicker pixel">{s.flavor}</p>
            <h3 className="flavor-name">{s.name}</h3>
            <div className="facts">
              <p className="facts-title">Información<br />nutricional</p>
              <p className="facts-sub pixel">{s.latin} · ración: 1 ajolote</p>
              {s.facts.map(([k, v]) => (
                <div key={k} className="facts-row"><span>{k}</span><b>{v}%</b></div>
              ))}
              <p className="facts-note">{s.note}</p>
            </div>
            <span className="flavor-sticker pixel" aria-hidden="true">0{i + 1}</span>
          </article>
        ))}
      </div>
      <div className="flavors-progress"><b data-skins-bar /></div>
    </section>
  )
}

// ───────────────────────── 06 · SU DÍA ─────────────────────────
const NOTES = [
  { h: '08:30', app: 'comida.exe', t: 'Axo tiene hambre', p: 'Ha hecho una burbuja con forma de gamba. Es una indirecta.', c: PAL.peach },
  { h: '11:05', app: 'mimos.app', t: 'Te ha traído una burbuja', p: 'La ha dejado al lado del cursor. Aceptarla sube su ánimo un 20%.', c: PAL.pink },
  { h: '14:20', app: 'siesta.zzz', t: 'Siesta en curso', p: 'Dejaste de teclear y se ha dormido sobre la barra de tareas.', c: PAL.lilac },
  { h: '17:45', app: 'axo.exe', t: '¡6 horas de trabajo!', p: 'Axo te aplaude con las cuatro patas. Bueno, lo intenta.', c: PAL.butter },
  { h: '22:40', app: 'axo.exe', t: 'Buenas noches', p: 'Se acurruca en la esquina de la pantalla. Mañana más.', c: PAL.sky },
]

function Day() {
  return (
    <section id="dia" className="day" data-chapter data-bg="cream">
      <div className="day-head">
        <p className="pill pixel"><i />06 · Su día</p>
        <h2 className="h2" data-split="lines">Un día<br />con <span className="hl">Axo</span></h2>
        <p className="lede" data-split="lines">Sin spam: cinco avisos al día, como mucho. Todos adorables.</p>
      </div>
      <div className="notes" data-notes>
        {NOTES.map((n, i) => (
          <div key={i} className="note" style={{ ['--c' as string]: n.c }}>
            <span className="note-icon"><PixelSprite fps={6} /></span>
            <div className="note-body">
              <p className="note-meta pixel"><span>{n.app}</span><span>{n.h}</span></p>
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
    if (k === 'party') gsap.to(scene, { party: v ? 1 : 0, duration: 0.6 })
    if (k === 'turbo') gsap.to(scene, { turbo: v ? 1 : 0, duration: 0.8 })
  }
  const rows: { k: keyof typeof s; t: string; p: string }[] = [
    { k: 'look', t: 'Seguirte con la mirada', p: 'Gira la cabeza hacia tu cursor.' },
    { k: 'party', t: 'Branquias de fiesta', p: 'Las abre al máximo. Para celebrar cosas.' },
    { k: 'turbo', t: 'Modo turbo', p: 'Nada como si llegara tarde a algo.' },
    { k: 'night', t: 'Modo noche', p: 'Pantalla tenue para trabajar de madrugada.' },
  ]
  return (
    <section id="ajustes" className="settings" data-chapter data-bg="sky">
      <div className="settings-head">
        <p className="pill pixel"><i />07 · Ajustes</p>
        <h2 className="h2" data-split="lines">Tú mandas.<br /><span className="hl">Pruébalo.</span></h2>
        <p className="lede" data-split="lines">Estos interruptores funcionan de verdad: el ajolote de esta página te hace caso.</p>
      </div>
      <div className="win settings-win" data-rise>
        <div className="win-bar"><span className="win-dots"><i /><i /><i /></span><span className="pixel">preferencias de Axo</span></div>
        <ul className="toggles">
          {rows.map((r) => (
            <li key={r.k}>
              <div><b>{r.t}</b><span>{r.p}</span></div>
              <button className="switch" role="switch" aria-checked={s[r.k]} aria-label={r.t} onClick={(e) => flip(r.k, e)} data-cursor="link"><i /></button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

// ───────────────────────── 08 · ADÓPTALO ─────────────────────────
function Adopt() {
  const [os, setOs] = useState('macOS')
  const burst = (e: React.MouseEvent) => {
    e.preventDefault()
    scene.poke++
    const host = e.currentTarget as HTMLElement
    const r = host.getBoundingClientRect()
    const colors = [PAL.bubble, PAL.hot, PAL.lilac, PAL.mint, PAL.butter, PAL.peach]
    for (let i = 0; i < 28; i++) {
      const b = document.createElement('i')
      b.className = i % 3 ? 'burst-bubble' : 'burst-heart'
      b.style.left = r.left + r.width / 2 + 'px'
      b.style.top = r.top + r.height / 2 + 'px'
      b.style.setProperty('--c', colors[i % colors.length])
      document.body.appendChild(b)
      const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 220
      gsap.fromTo(b, { scale: 0.2 }, { x: Math.cos(a) * d, y: Math.sin(a) * d - 60, scale: 0.6 + Math.random() * 0.8, rotate: (Math.random() - 0.5) * 120, autoAlpha: 0, duration: 1.2 + Math.random() * 0.6, ease: 'power3.out', onComplete: () => b.remove() })
    }
    gsap.fromTo(host, { scaleX: 1.15, scaleY: 0.85 }, { scaleX: 1, scaleY: 1, duration: 1, ease: 'elastic.out(1.3, 0.3)' })
  }
  return (
    <section id="adopta" className="adopt" data-chapter data-bg="bubble">
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track" data-marquee>
          {Array.from({ length: 4 }).map((_, i) => <span key={i}>¡Adóptalo! <i>✿</i> gratis <i>✿</i> sin anuncios <i>✿</i> </span>)}
        </div>
      </div>
      <div className="adopt-box">
        <p className="adopt-q">¿Para qué sistema?</p>
        <div className="os-chips" role="radiogroup">
          {['macOS', 'Windows', 'Linux'].map((o) => (
            <button key={o} role="radio" aria-checked={os === o} onClick={() => setOs(o)} className="chip" data-cursor="link">{o}</button>
          ))}
        </div>
        <a href="#adopta" className="btn btn-mega" onClick={burst} data-cursor="link">Adoptar a Axo<small className="pixel">para {os} · v1.0 · gratis</small></a>
        <p className="adopt-small pixel">Sin cuentas · sin anuncios · sin rastreo</p>
      </div>
      <footer className="foot">
        <p className="foot-word" aria-hidden="true">axolot</p>
        <div className="foot-row pixel">
          <span>Hecho con píxeles, burbujas y mucho cariño</span>
          <span>© 2026 Axolot OS</span>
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
