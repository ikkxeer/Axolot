import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { SW, SH, drawAxolotl } from '../sprite/axolotl'
import { PAL, SKINS } from '../lib/palette'

const W = 200, H = 112, FLOOR = 96

interface Pellet { x: number; y: number; vy: number }
interface Fx { x: number; y: number; t: number; kind: 'heart' | 'z' | 'bubble' }

const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']

/**
 * Mini-aplicación jugable: así se vería Axolot en tu escritorio.
 * Dar de comer, acariciar y dormir modifican sus necesidades en tiempo real.
 */
export default function Pond() {
  const cv = useRef<HTMLCanvasElement>(null)
  const [stats, setStats] = useState({ hunger: 58, mood: 72, energy: 46 })
  const [skin, setSkin] = useState(0)
  const [sleeping, setSleeping] = useState(false)
  const [msg, setMsg] = useState('Nadando')
  const api = useRef<{ feed: () => void; pet: () => void; sleep: (v: boolean) => void } | null>(null)
  const skinRef = useRef(0)
  skinRef.current = skin

  useEffect(() => {
    const c = cv.current!
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    const st = { x: 70, tx: 120, dir: 1, eat: 0, happy: 0, sleep: false, t: 0, hunger: 58, mood: 72, energy: 46, wanderT: 2 }
    const pellets: Pellet[] = []
    const fx: Fx[] = []
    let visible = false, raf = 0, last = performance.now(), uiT = 0

    const say = (m: string) => setMsg(m)
    api.current = {
      feed: () => {
        if (st.sleep) { say('Está descansando'); return }
        for (let i = 0; i < 4; i++) pellets.push({ x: 24 + Math.random() * (W - 48), y: -4 - i * 9, vy: 0 })
        say('Comiendo')
      },
      pet: () => {
        st.happy = 1.6
        st.mood = Math.min(100, st.mood + 16)
        for (let i = 0; i < 3; i++) fx.push({ x: st.x + (Math.random() - 0.5) * 16, y: FLOOR - 30, t: i * -0.15, kind: 'heart' })
        say(st.sleep ? 'Sonríe en sueños' : 'Contento')
      },
      sleep: (v) => { st.sleep = v; say(v ? 'Descansando' : 'Activo') },
    }

    const draw = () => {
      // agua con bandas de luz pixeladas
      ctx.fillStyle = st.sleep ? '#CFC7EA' : '#DDF2EC'
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = st.sleep ? '#D9D2F0' : '#EAF8F3'
      for (let i = 0; i < 6; i++) {
        const y = 10 + i * 13 + Math.round(Math.sin(st.t * 0.8 + i) * 2)
        ctx.fillRect((i * 37 + Math.round(st.t * 6)) % (W + 40) - 40, y, 26, 1)
      }
      // arena y plantas
      ctx.fillStyle = st.sleep ? '#E4D8E6' : '#F6E9E1'; ctx.fillRect(0, FLOOR, W, H - FLOOR)
      ctx.fillStyle = st.sleep ? '#D3C4D8' : '#EBD7CB'
      for (let i = 0; i < W; i += 7) ctx.fillRect(i + ((i * 13) % 5), FLOOR + 3 + ((i * 7) % 6), 2, 1)
      ctx.fillStyle = st.sleep ? '#A79BCB' : '#A6DCC6'
      for (const px of [14, 22, 160, 170, 182]) {
        const hgt = 14 + (px % 9)
        for (let k = 0; k < hgt; k++) ctx.fillRect(px + Math.round(Math.sin(st.t * 1.6 + k * 0.4 + px) * 1.2), FLOOR - k, 2, 1)
      }
      // comida
      ctx.fillStyle = '#C98A5A'
      for (const p of pellets) ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2)
      // ajolote
      const sx = Math.round(st.x - SW / 2), sy = FLOOR - SH + 3
      drawAxolotl(ctx, sx, sy, 1, st.sleep ? st.t * 0.2 : st.t, SKINS[skinRef.current], st.dir < 0, {
        eyesClosed: st.sleep, mouthOpen: st.eat > 0, still: st.sleep, happy: st.happy > 0,
      })
      // efectos
      for (const f of fx) {
        if (f.t < 0) continue
        const y = Math.round(f.y - f.t * 14)
        if (f.kind === 'heart') {
          ctx.fillStyle = PAL.hot
          HEART.forEach((row, r) => [...row].forEach((ch, q) => { if (ch === '#') ctx.fillRect(Math.round(f.x) + q, y + r, 1, 1) }))
        } else if (f.kind === 'z') {
          ctx.fillStyle = PAL.berry
          const x = Math.round(f.x + f.t * 6)
          ctx.fillRect(x, y, 4, 1); ctx.fillRect(x + 2, y + 1, 1, 1); ctx.fillRect(x + 1, y + 2, 1, 1); ctx.fillRect(x, y + 3, 4, 1)
        } else {
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(Math.round(f.x), y, 2, 2)
        }
      }
      if (st.sleep) { ctx.fillStyle = 'rgba(28,20,32,0.06)'; ctx.fillRect(0, 0, W, H) }
    }

    const step = (dt: number) => {
      st.t += dt
      // necesidades
      if (st.sleep) { st.energy = Math.min(100, st.energy + dt * 6); st.hunger = Math.max(0, st.hunger - dt * 0.4) }
      else { st.energy = Math.max(0, st.energy - dt * 0.5); st.hunger = Math.max(0, st.hunger - dt * 0.9); st.mood = Math.max(0, st.mood - dt * 0.35) }
      st.happy = Math.max(0, st.happy - dt)
      st.eat = Math.max(0, st.eat - dt)
      // comida que cae
      for (const p of pellets) { if (p.y < FLOOR - 1) { p.vy = Math.min(p.vy + dt * 60, 22); p.y = Math.min(FLOOR - 1, p.y + p.vy * dt) } }
      // decide destino
      const mouthX = () => st.x + st.dir * 20
      if (!st.sleep) {
        const landed = pellets.filter((p) => p.y > 10)
        if (landed.length) {
          landed.sort((a, b) => Math.abs(a.x - st.x) - Math.abs(b.x - st.x))
          st.tx = landed[0].x - st.dir * 0
          const target = landed[0]
          if (Math.abs(target.x - mouthX()) < 4 && target.y > FLOOR - 8) {
            pellets.splice(pellets.indexOf(target), 1)
            st.eat = 0.45
            st.hunger = Math.min(100, st.hunger + 11)
            st.mood = Math.min(100, st.mood + 3)
          }
          const goal = target.x - st.dir * 20
          const d = goal - st.x
          if (Math.abs(d) > 1) { st.dir = target.x > st.x ? 1 : -1; st.x += Math.sign(d) * Math.min(Math.abs(d), dt * 26) }
        } else {
          st.wanderT -= dt
          if (st.wanderT < 0) { st.tx = 30 + Math.random() * (W - 60); st.wanderT = 3 + Math.random() * 4 }
          const d = st.tx - st.x
          if (Math.abs(d) > 1 && st.eat <= 0) { st.dir = Math.sign(d); st.x += Math.sign(d) * Math.min(Math.abs(d), dt * (st.energy < 20 ? 7 : 14)) }
        }
        if (Math.random() < dt * 0.6) fx.push({ x: mouthX(), y: FLOOR - 16, t: 0, kind: 'bubble' })
      } else if (Math.random() < dt * 0.9) fx.push({ x: st.x + st.dir * 14, y: FLOOR - 26, t: 0, kind: 'z' })
      st.x = Math.max(24, Math.min(W - 24, st.x))
      for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; if (fx[i].t > 2.2) fx.splice(i, 1) }
    }

    const loop = (now: number) => {
      if (!visible || document.hidden) { raf = 0; return }
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      step(dt)
      draw()
      uiT += dt
      if (uiT > 0.25) { uiT = 0; setStats({ hunger: st.hunger, mood: st.mood, energy: st.energy }) }
    }
    const sync = () => {
      if (visible && !document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(loop) }
      else if ((!visible || document.hidden) && raf) { cancelAnimationFrame(raf); raf = 0 }
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync() })
    io.observe(c)
    document.addEventListener('visibilitychange', sync)
    const click = (e: PointerEvent) => {
      const r = c.getBoundingClientRect()
      const x = ((e.clientX - r.left) / r.width) * W
      if (Math.abs(x - st.x) < 26) api.current?.pet()
    }
    c.addEventListener('pointerdown', click)
    draw()
    return () => {
      if (raf) cancelAnimationFrame(raf)
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
      c.removeEventListener('pointerdown', click)
    }
  }, [])

  const toggleSleep = () => { const v = !sleeping; setSleeping(v); api.current?.sleep(v) }
  const meter = (label: string, v: number) => (
    <div className="pm" key={label}>
      <span className="pm-head"><span>{label}</span><b>{Math.round(v)}</b></span>
      <i><b style={{ transform: `scaleX(${v / 100})` }} /></i>
    </div>
  )

  return (
    <div className="win pond" data-pond>
      <div className="win-bar">
        <span className="win-dots"><i /><i /><i /></span>
        <span className="win-title">Axolot</span>
        <span className="pond-skins" role="group" aria-label="Piel">
          {SKINS.map((s, i) => (
            <button key={s.id} aria-label={s.name} aria-pressed={skin === i} onClick={() => setSkin(i)} style={{ background: s.body }} />
          ))}
        </span>
      </div>
      <div className="pond-stage">
        <canvas ref={cv} width={W} height={H} className="pond-canvas" aria-label="Estanque con el ajolote. Pulsa sobre él para interactuar." />
        <p className="pond-msg"><b className={sleeping ? 'off' : ''} />{msg}</p>
      </div>
      <div className="pond-foot">
        <div className="pond-meters">
          {meter('Alimento', stats.hunger)}
          {meter('Ánimo', stats.mood)}
          {meter('Energía', stats.energy)}
        </div>
        <div className="pond-actions">
          <button onClick={(e) => { api.current?.feed(); pop(e) }}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="6" cy="12" r="2" /><circle cx="11" cy="8" r="2" /><circle cx="14" cy="13" r="2" /></svg>Comer
          </button>
          <button onClick={(e) => { api.current?.pet(); pop(e) }}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16.5C4.8 13 3 10.4 3.6 7.6 4.2 5 7.5 4.3 10 7c2.5-2.7 5.8-2 6.4.6.6 2.8-1.2 5.4-6.4 8.9Z" /></svg>Mimo
          </button>
          <button onClick={(e) => { toggleSleep(); pop(e) }} aria-pressed={sleeping}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8Z" /></svg>{sleeping ? 'Despertar' : 'Dormir'}
          </button>
        </div>
      </div>
    </div>
  )
}

function pop(e: React.MouseEvent) {
  gsap.fromTo(e.currentTarget, { scale: 0.96 }, { scale: 1, duration: 0.5, ease: 'power3.out' })
}
