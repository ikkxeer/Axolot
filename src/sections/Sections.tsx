import { useRef, useState } from 'react'
import { gsap } from 'gsap'
import PixelSprite from '../components/PixelSprite'
import Pond from '../components/Pond'
import Vignette, { type Mode } from '../components/Vignette'
import { SKINS } from '../lib/palette'

const SPOTS = [
  { key: 'gills', n: '01', t: 'Branquias', p: 'Seis plumas de coral que se mecen solas. Se abren cuando algo le llama la atención — por ejemplo, tu cursor.', side: 'r' },
  { key: 'smile', n: '02', t: 'Sonrisa', p: 'Permanente, de fábrica. Ni un lunes por la mañana consigue borrarla.', side: 'l' },
  { key: 'hand', n: '03', t: 'Manos', p: 'Cuatro dedos delante, cinco detrás. Torpes, blanditas, perfectas para pasear por tu barra de tareas.', side: 'l' },
  { key: 'tail', n: '04', t: 'Cola', p: 'Una aleta translúcida que marca el ritmo. Cuanto más contento está, más ondula.', side: 'r' },
]

const RITUALS: { mode: Mode; t: string; h: string; p: string }[] = [
  { mode: 'eat', t: 'Come', h: '08:30', p: 'Pide comida a sus horas con una burbuja. Si te olvidas, no se enfada: solo te mira un poco más.' },
  { mode: 'sleep', t: 'Duerme', h: '14:00', p: 'Si dejas de teclear, se enrosca y se queda dormido. Al volver, abre un ojo y finge que no.' },
  { mode: 'play', t: 'Juega', h: '17:15', p: 'Persigue burbujas, salta cuando lo acaricias y celebra contigo cuando cierras la última pestaña.' },
  { mode: 'explore', t: 'Explora', h: '22:40', p: 'Aprende rutas por tus ventanas y se asoma por los bordes cuando cree que nadie mira.' },
]

function Badge() {
  return (
    <div className="badge" aria-hidden="true">
      <svg viewBox="0 0 200 200">
        <defs><path id="badge-c" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" /></defs>
        <text><textPath href="#badge-c">Descarga gratis ✶ Windows · macOS · Linux ✶ v1.0 ✶ </textPath></text>
      </svg>
      <PixelSprite className="badge-sprite" />
    </div>
  )
}

function Rituals() {
  const [mode, setMode] = useState<Mode>('eat')
  const vig = useRef<HTMLDivElement>(null)
  const pos = useRef({ x: 0, y: 0, qx: null as null | ((v: number) => void), qy: null as null | ((v: number) => void), qr: null as null | ((v: number) => void) })
  const move = (e: React.PointerEvent) => {
    const el = vig.current!
    const p = pos.current
    if (!p.qx) {
      p.qx = gsap.quickTo(el, 'x', { duration: 0.7, ease: 'power3.out' })
      p.qy = gsap.quickTo(el, 'y', { duration: 0.7, ease: 'power3.out' })
      p.qr = gsap.quickTo(el, 'rotate', { duration: 0.9, ease: 'power3.out' })
    }
    p.qx(e.clientX); p.qy!(e.clientY)
    p.qr!(Math.max(-14, Math.min(14, (e.clientX - p.x) * 0.6)))
    p.x = e.clientX
  }
  return (
    <ul className="rituals" onPointerMove={move}
      onPointerEnter={() => gsap.to(vig.current, { clipPath: 'inset(0% 0% 0% 0% round 14px)', duration: 0.8, ease: 'expo.out' })}
      onPointerLeave={() => gsap.to(vig.current, { clipPath: 'inset(50% 50% 50% 50% round 14px)', duration: 0.6, ease: 'expo.out' })}>
      {RITUALS.map((r, i) => (
        <li key={r.mode} className="ritual" data-ritual={i} onPointerEnter={() => setMode(r.mode)}>
          <i className="ritual-line" />
          <span className="ritual-h mono">{r.h}</span>
          <h3 className="ritual-t"><span>{r.t}</span></h3>
          <p className="ritual-p">{r.p}</p>
        </li>
      ))}
      <div ref={vig} className="vignette" aria-hidden="true"><Vignette mode={mode} /></div>
    </ul>
  )
}

export default function Sections() {
  return (
    <main>
      {/* ───────── 01 · HERO ───────── */}
      <section id="inicio" className="hero" data-chapter data-bg="sky">
        <div className="hero-meta mono">
          <span data-intro>Ambystoma mexicanum</span>
          <span data-intro>Xochimilco · 19°15′N 99°06′W</span>
        </div>
        <h1 className="hero-title" aria-label="Un ajolote para tu escritorio">
          <span className="ht ht-1" data-hero-line>Un ajolote</span>
          <span className="ht ht-2" data-hero-line><em>para tu</em> escritorio</span>
        </h1>
        <div className="hero-foot">
          <p className="hero-lede" data-intro>Axolot es una mascota en pixel art que vive en una esquina de tu pantalla. Respira, come, duerme y te mira cuando pasas.</p>
          <a className="hero-cta" href="#descarga" data-intro data-cursor="link"><span>Descargar gratis</span><i aria-hidden="true">↓</i></a>
          <div data-intro><Badge /></div>
        </div>
        <p className="hero-hint mono" data-intro>Acerca el cursor · te mira</p>
      </section>

      {/* ───────── 02 · MANIFIESTO ───────── */}
      <section id="manifiesto" className="manifesto" data-chapter data-bg="milk">
        <p className="kicker mono">02 — Manifiesto</p>
        <p className="manifesto-text">
          No es otra app. Es alguien <span className="inline-sprite"><PixelSprite fps={8} /></span> pequeño que respira a tu lado,
          se aburre si no le haces caso y <em>celebra contigo</em> cuando por fin cierras el portátil.
        </p>
        <p className="manifesto-sign mono">— Hecho a mano, píxel a píxel</p>
      </section>

      {/* ───────── 03 · ANATOMÍA ───────── */}
      <section id="anatomia" className="anatomy" data-chapter data-bg="lilac">
        <div className="anatomy-head">
          <p className="kicker mono">03 — Anatomía</p>
          <h2 className="h2" data-split="lines">Anatomía de<br /><em>un compañero</em></h2>
        </div>
        <p className="anatomy-count mono"><span data-spot-count>01</span> / 04</p>
        <svg className="spot-lines" aria-hidden="true"><g data-spot-svg /></svg>
        <ol className="spots">
          {SPOTS.map((s) => (
            <li key={s.key} className={`spot spot-${s.side}`} data-spot={s.key}>
              <i className="spot-dot" />
              <div className="spot-card">
                <span className="mask"><span className="spot-n mono" data-sl>{s.n}</span></span>
                <span className="mask"><span className="spot-t" data-sl>{s.t}</span></span>
                <span className="mask"><span className="spot-p" data-sl>{s.p}</span></span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ───────── 04 · PÍXEL ───────── */}
      <section id="pixel" className="pixelsec" data-chapter data-bg="peach">
        <p className="kicker mono">04 — Del volumen al píxel</p>
        <h2 className="px-title">
          <span className="px-a">Nace en<br /><em>tres dimensiones.</em></span>
          <span className="px-b">Vive en<br /><em>píxeles.</em></span>
        </h2>
        <div className="px-meter">
          <span className="mono">Resolución</span>
          <b className="pixel" data-res>100%</b>
          <span className="mono px-cap">Cada fotograma del sprite se dibuja a partir de este modelo.</span>
        </div>
      </section>

      {/* ───────── 05 · ESCRITORIO ───────── */}
      <section id="escritorio" className="desk" data-chapter data-bg="aqua">
        <div className="desk-copy">
          <p className="kicker mono">05 — En tu escritorio</p>
          <h2 className="h2" data-split="lines">Pruébalo<br /><em>aquí mismo.</em></h2>
          <p className="lede" data-split="lines">Dale de comer, acarícialo o apágale la luz. Sus necesidades cambian en tiempo real, igual que en la app.</p>
        </div>
        <div className="desk-app" data-rise><Pond /></div>
      </section>

      {/* ───────── 06 · PIELES (scroll horizontal) ───────── */}
      <section id="pieles" className="skins" data-chapter data-bg="blush" data-bg-out="aqua">
        <div className="skins-head">
          <p className="kicker mono">06 — Pieles</p>
          <p className="mono"><span data-skin-count>01</span> / 04</p>
        </div>
        <div className="skins-track" data-skins-track>
          {SKINS.map((s, i) => (
            <article key={s.id} className="skin-panel">
              <span className="skin-index pixel">0{i + 1}</span>
              <h3 className="skin-name">{s.name}</h3>
              <div className="skin-info">
                <p className="mono">{s.latin}</p>
                <p className="skin-note">{s.note}</p>
                <span className="swatches">{[s.body, s.belly, s.gill].map((c) => <i key={c} style={{ background: c }} />)}</span>
              </div>
            </article>
          ))}
        </div>
        <div className="skins-progress"><b data-skins-bar /></div>
      </section>

      {/* ───────── 07 · RITUALES ───────── */}
      <section id="rituales" className="rituals-sec" data-chapter data-bg="milk">
        <div className="rituals-head">
          <p className="kicker mono">07 — Rituales</p>
          <h2 className="h2" data-split="lines">Un día<br /><em>en el estanque</em></h2>
        </div>
        <Rituals />
      </section>

      {/* ───────── 08 · DESCARGA ───────── */}
      <section id="descarga" className="get" data-chapter data-bg="sky">
        <div className="marquee" aria-hidden="true">
          <div className="marquee-track" data-marquee>
            {Array.from({ length: 4 }).map((_, i) => (
              <span key={i}>Llévatelo a casa <i>✶</i> <em>gratis</em> <i>✶</i> </span>
            ))}
          </div>
        </div>
        <h2 className="visually-hidden">Descarga Axolot</h2>
        <div className="get-grid">
          {[
            { os: 'macOS', v: '12 Monterey o superior', s: "Apple Silicon e Intel" },
            { os: 'Windows', v: 'Windows 10 y 11', s: "x64 y ARM" },
            { os: 'Linux', v: 'AppImage y .deb', s: "x64" },
          ].map((d) => (
            <a key={d.os} href="#descarga" className="get-card" data-magnetic data-cursor="link">
              <span className="get-os">{d.os}</span>
              <span className="mono">{d.v}</span>
              <span className="mono get-size">{d.s}</span>
              <span className="get-arrow" aria-hidden="true">↓</span>
            </a>
          ))}
        </div>
        <footer className="foot">
          <div className="foot-row mono">
            <span>Hecho con tinta, píxeles y mucho cariño.</span>
            <span>Sin anuncios · Sin cuentas · Sin rastreo</span>
            <span>© 2026 Axolot</span>
          </div>
          <p className="foot-word" aria-hidden="true">Axolot</p>
        </footer>
      </section>
    </main>
  )
}
