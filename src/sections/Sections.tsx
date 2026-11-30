import PlateCanvas from '../gl/PlateCanvas'
import PixelSprite from '../components/PixelSprite'
import { SKINS } from '../lib/palette'

const NOTES = [
  { k: 'A', t: 'Branquias', p: 'Tres plumas por lado que se mecen solas. Respiran, se agitan cuando algo le sorprende.', side: 'l' },
  { k: 'B', t: 'Sonrisa', p: 'La tiene siempre puesta, incluso los lunes. Es su rasgo más reconocible y no se negocia.', side: 'r' },
  { k: 'C', t: 'Cola', p: 'Una aleta ancha que ondula con calma. Es el ritmo de fondo de tu escritorio.', side: 'l' },
  { k: 'D', t: 'Patas', p: 'Pequeñas, torpes, perfectas. Caminan por tu barra de tareas y se asoman a las ventanas.', side: 'r' },
]

const CARE = [
  { t: 'Hambre', p: 'Le gusta comer a sus horas. Si te olvidas, te lo hace saber sin dramatismos: una burbuja, una mirada.' },
  { t: 'Cariño', p: 'Un clic es una caricia. Responde con corazones de píxeles y un pequeño salto.' },
  { t: 'Sueño', p: 'Cuando dejas de teclear, se enrosca y duerme. Cuando vuelves, abre un ojo y finge que no pasó nada.' },
  { t: 'Juego', p: 'Persigue burbujas, explora tus ventanas y aprende rutas nuevas por la barra de tareas.' },
]

export default function Sections() {
  return (
    <main>
      {/* 01 · HERO */}
      <section id="inicio" className="hero" data-chapter data-bg="sky">
        <p className="hero-eyebrow pixel">Mascota de escritorio · Windows · macOS · Linux</p>
        <h1 className="hero-title" aria-label="Axolot">Axolot</h1>
        <p className="hero-sub">Un ajolote en pixel art que nada por tu escritorio mientras tú trabajas.</p>
        <div className="scroll-cue pixel"><span>Desliza</span><i /></div>
      </section>

      {/* 02 · MANIFIESTO */}
      <section id="manifiesto" className="manifesto" data-chapter data-bg="cream">
        <p className="eyebrow pixel">01 — Manifiesto</p>
        <p className="manifesto-text">
          No es otra aplicación. Es un compañero pequeño que respira, parpadea y se acomoda en una esquina de tu pantalla mientras el día pasa.
        </p>
        <PlateCanvas variant={0} className="manifesto-plate" label="Ilustración de un ajolote de píxeles flotando en un estanque" />
        <p className="caption pixel manifesto-cap">Fig. 1 — El estanque, en píxeles.</p>
      </section>

      {/* 03 · ANATOMÍA */}
      <section id="anatomia" className="anatomy" data-chapter data-bg="lavender">
        <div className="anatomy-head">
          <p className="eyebrow pixel">02 — Anatomía</p>
          <h2 data-split="lines">Pequeño por fuera,<br />enorme por dentro.</h2>
        </div>
        <ol className="notes">
          {NOTES.map((n) => (
            <li key={n.k} className={`note note-${n.side}`}>
              <i className="note-line" />
              <div className="note-body">
                <span className="note-k pixel">{n.k}</span>
                <h3>{n.t}</h3>
                <p>{n.p}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* 04 · DEL VOLUMEN AL PÍXEL */}
      <section id="pixel" className="pixelsec" data-chapter data-bg="peach">
        <p className="eyebrow pixel">03 — Del volumen al píxel</p>
        <h2 className="px-title">
          <span className="px-l1">Nace en tres dimensiones.</span>
          <span className="px-l2">Vive en píxeles.</span>
        </h2>
        <div className="meter pixel">
          <span>Resolución</span>
          <b data-res>100%</b>
          <i className="meter-bar"><u data-bar /></i>
        </div>
      </section>

      {/* 05 · ESCRITORIO */}
      <section id="escritorio" className="desk" data-chapter data-bg="mint">
        <div className="desk-copy">
          <p className="eyebrow pixel">04 — En tu escritorio</p>
          <h2 data-split="lines">Una esquina de tu pantalla,<br />con vida propia.</h2>
          <p className="lede" data-split="lines">
            Axolot camina por tu barra de tareas, duerme cuando paras y se asoma cuando vuelves. Nunca estorba: se deja atravesar por los clics.
          </p>
        </div>
        <div className="desk-plate-wrap" data-parallax="0.18">
          <PlateCanvas variant={1} className="desk-plate" label="Ilustración de una ventana de escritorio con un ajolote de píxeles" />
        </div>
        <div className="taskbar">
          <div className="walker" data-walker data-cursor="pet">
            <span className="bubble pixel">¡hola!</span>
            <PixelSprite skin={0} className="walker-sprite" />
          </div>
        </div>
        <p className="caption pixel desk-cap">Pulsa al ajolote.</p>
      </section>

      {/* 06 · PIELES */}
      <section id="pieles" className="skins" data-chapter data-bg="rose" data-bg-out="mint">
        <p className="eyebrow pixel">05 — Pieles</p>
        <h2 className="visually-hidden">Cuatro pieles</h2>
        <div className="skin-names" aria-hidden="true">
          {SKINS.map((s) => (
            <span key={s.id} className="skin-word">{s.name}</span>
          ))}
        </div>
        <p className="skin-latin pixel" data-latin />
        <ul className="skin-ticks">
          {SKINS.map((s) => (
            <li key={s.id} className="skin-tick"><i /><span className="pixel">{s.name}</span></li>
          ))}
        </ul>
      </section>

      {/* 07 · CUIDADOS */}
      <section id="cuidados" className="care" data-chapter data-bg="cream">
        <div className="care-head">
          <p className="eyebrow pixel">06 — Cuidados</p>
          <h2 data-split="lines">Se cuida<br />con muy poco.</h2>
        </div>
        <ul className="rows">
          {CARE.map((c, i) => (
            <li key={c.t} className="row" data-cursor="row">
              <i className="row-line" />
              <span className="row-n pixel">0{i + 1}</span>
              <h3>{c.t}</h3>
              <p>{c.p}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 08 · DESCARGA */}
      <section id="descarga" className="get" data-chapter data-bg="sky">
        <p className="eyebrow pixel">07 — Descarga</p>
        <h2 className="get-title" data-split="chars">Llévalo<br />contigo.</h2>
        <PlateCanvas variant={2} className="get-plate" label="Cuatro pieles de ajolote en pixel art" />
        <div className="get-links">
          <a className="get-link" href="#descarga" data-cursor="link"><span>Windows</span><small className="pixel">10 · 11</small></a>
          <a className="get-link" href="#descarga" data-cursor="link"><span>macOS</span><small className="pixel">12 o superior</small></a>
          <a className="get-link" href="#descarga" data-cursor="link"><span>Linux</span><small className="pixel">AppImage · .deb</small></a>
        </div>
        <footer className="foot pixel">
          <span>Hecho con tinta, píxeles y cariño.</span>
          <span>© 2026 Axolot</span>
        </footer>
      </section>
    </main>
  )
}
