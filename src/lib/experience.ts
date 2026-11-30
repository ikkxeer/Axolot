import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { EASE, hold, lerp, smooth } from './eases'
import { bg, SKINS, type BgName } from './palette'
import { lenis } from './smooth'
import { scene, type Pose } from '../three/state'
import type { World, AnchorKey } from '../three/World'
import { CHAPTERS, goTo } from '../components/Chrome'

gsap.registerPlugin(ScrollTrigger, SplitText)

const P = (o: Partial<Pose>): Pose => ({ x: 0, y: 0, z: 0, ry: -0.6, rx: 0.08, rz: 0, s: 1, az: 0, el: 0.1, dist: 7, energy: 0.35, portrait: 0, my: 0, ms: 1, ...o })

/** Encuadre del ajolote en cada capítulo (escritorio 16:9; my/ms adaptan vertical/móvil). */
const POSES: Record<string, Pose> = {
  inicio: P({ s: 0.7, portrait: 1, ry: -0.72, el: 0.11, energy: 0.22, my: -0.25, ms: 0.96 }),
  conocelo: P({ x: 0.05, y: -0.14, s: 0.95, el: 0.16, dist: 6.6, energy: 0.2, my: 0.18, ms: 0.86 }),
  pixel: P({ x: 1.15, y: -0.22, s: 1.0, energy: 0.4, my: 0.26, ms: 0.84 }),
  juega: P({ x: -1.4, y: -0.6, s: 0.55, energy: 0.5, my: 0.2, ms: 0.8 }),
  sabores: P({ x: 1.2, y: -0.12, s: 1.05, energy: 0.35, my: 0.62, ms: 0.80 }),
  dia: P({ x: -2.0, y: -0.6, s: 0.72, ry: -0.35, energy: 0.55, my: 0.12, ms: 0.94 }),
  ajustes: P({ x: 1.75, y: -0.22, s: 0.85, ry: -0.95, energy: 0.4, my: 0.48, ms: 0.82 }),
  adopta: P({ x: 0, y: 0.62, s: 0.6, ry: -0.6, energy: 0.85, my: 0.68, ms: 0.92 }),
}

const ORIGINS: [number, number][] = [[0.0, -1.2], [-1.4, 0.8], [1.4, 0.7], [-0.4, -1.1], [1.3, -0.9], [-1.5, -0.3], [0.9, 1.0], [0.0, 0.0]]
const keys: (keyof Pose)[] = ['x', 'y', 'z', 'ry', 'rx', 'rz', 's', 'az', 'el', 'dist', 'energy', 'portrait', 'my', 'ms']
const mixPose = (a: Pose, b: Pose, t: number) => { for (const k of keys) scene.pose[k] = lerp(a[k], b[k], t) }
const SPOT_ORBIT = [-0.35, 0.55, 0.95, 1.9]

export interface Experience { playIntro: () => void; destroy: () => void }

export function initExperience(world: World, reduced: boolean): Experience {
  scene.reduced = reduced
  const mobile = window.matchMedia('(max-width: 760px)').matches
  const secs = gsap.utils.toArray<HTMLElement>('[data-chapter]')
  const label = document.querySelector<HTMLElement>('[data-chapter-label]')
  const dockItems = gsap.utils.toArray<HTMLElement>('[data-dock]')
  let introTl: gsap.core.Timeline | null = null
  const cleanups: (() => void)[] = []

  // enlaces internos ("Adoptar", "Conócelo"...) con transición de burbujas
  const onGoto = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-goto]')
    if (!a) return
    e.preventDefault()
    goTo(a.dataset.goto!, e.clientX, e.clientY)
  }
  document.addEventListener('click', onGoto)
  cleanups.push(() => document.removeEventListener('click', onGoto))

  // onda acuática al pulsar botones o interruptores
  const spawnRipple = (x: number, y: number) => {
    if (reduced) return
    const ring = document.createElement('i')
    ring.className = 'water-ripple'
    ring.style.left = `${x}px`
    ring.style.top = `${y}px`
    document.body.appendChild(ring)
    ring.addEventListener('animationend', () => ring.remove(), { once: true })
  }
  const onRipple = (e: MouseEvent) => {
    const t = (e.target as HTMLElement).closest('.btn, .mb-cta, .switch, .chip, .win-skins button, .pond-skins button')
    if (t) spawnRipple(e.clientX, e.clientY)
  }
  document.addEventListener('click', onRipple)
  cleanups.push(() => document.removeEventListener('click', onRipple))

  // inclinación 3D sutil con brillo en tarjetas flotantes (solo escritorio)
  if (!mobile && !reduced) {
    const cards = gsap.utils.toArray<HTMLElement>('.spec, .facts, .settings-win, .pond')
    const tiltCleanups: (() => void)[] = []
    cards.forEach((card) => {
      const onMove = (e: PointerEvent) => {
        const r = card.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width
        const py = (e.clientY - r.top) / r.height
        card.style.setProperty('--gx', `${px * 100}%`)
        card.style.setProperty('--gy', `${py * 100}%`)
        gsap.to(card, {
          rotateX: (0.5 - py) * 7,
          rotateY: (px - 0.5) * 8,
          transformPerspective: 900,
          duration: 0.35,
          ease: 'power3.out',
          overwrite: 'auto',
        })
      }
      const onLeave = () => {
        gsap.to(card, { rotateX: 0, rotateY: 0, duration: 0.55, ease: 'power3.out', overwrite: 'auto' })
      }
      card.classList.add('tilt-card')
      card.addEventListener('pointermove', onMove, { passive: true })
      card.addEventListener('pointerleave', onLeave)
      tiltCleanups.push(() => {
        card.removeEventListener('pointermove', onMove)
        card.removeEventListener('pointerleave', onLeave)
      })
    })
    cleanups.push(() => tiltCleanups.forEach((f) => f()))
  }

  const ctx = gsap.context(() => {
    scene.colA = bg('pink'); scene.colB = bg('pink'); scene.ink = 0
    Object.assign(scene.pose, POSES.inicio)
    Object.assign(scene, { orbit: 0, turn: 0, pixelA: 0, pixelFade: 1, skinPos: 0, hide: 0, followW: 1, clip: 1 })

    let cur = -1
    const setLabel = (i: number) => {
      if (i === cur) return
      cur = i
      dockItems.forEach((d, k) => d.classList.toggle('on', k === i))
      if (!label) return
      gsap.to(label, { yPercent: -110, duration: 0.25, ease: 'power2.in', overwrite: true, onComplete: () => {
        label.textContent = CHAPTERS[i].label
        gsap.fromTo(label, { yPercent: 110 }, { yPercent: 0, duration: 0.5, ease: EASE.silk })
      } })
    }
    setLabel(0)

    // batería = progreso de lectura
    const bar = document.querySelector<HTMLElement>('[data-progress]')
    const num = document.querySelector<HTMLElement>('[data-progress-num]')
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (s) => {
        scene.scroll = s.scroll() / window.innerHeight
        if (bar) bar.style.transform = `scaleX(${s.progress})`
        if (num) num.textContent = `${Math.round(s.progress * 100)}%`
      },
    })

    const split = (el: Element, type: string, mask?: 'lines' | 'words' | 'chars') =>
      SplitText.create(el as HTMLElement, { type, mask, linesClass: 'sl-line', wordsClass: 'sl-word', charsClass: 'sl-char', maskClass: 'sl-mask' })

    const pin = (sec: HTMLElement, len: string) => ({
      trigger: sec, start: 'top top', pin: true, scrub: 0.8, anticipatePin: 1,
      end: mobile ? len.replace(/(\d+)%/, (_m, n) => `${Math.round(+n * 0.8)}%`) : len,
    })

    /** Frontera entre capítulos: burbujas repintan el fondo y la cámara cambia de encuadre. */
    const chapter = (id: string) => {
      const sec = document.getElementById(id)!
      const i = secs.indexOf(sec)
      if (i === 0) {
        ScrollTrigger.create({ id: 'at-' + id, trigger: sec, start: 'top top', end: 'top top' })
      } else {
        const prev = secs[i - 1]
        const from = (prev.dataset.bgOut ?? prev.dataset.bg) as BgName
        const to = sec.dataset.bg as BgName
        const p0 = POSES[prev.id], p1 = POSES[id]
        ScrollTrigger.create({
          id: 'at-' + id, trigger: sec, start: 'top 90%', end: 'top 10%',
          onUpdate: (self) => {
            const p = self.progress
            const sp = smooth(p)
            const arc = Math.sin(p * Math.PI)
            scene.colA = bg(from); scene.colB = bg(to)
            scene.ink = hold(p, 0.06, 0.94)
            scene.origin = ORIGINS[i % ORIGINS.length]
            mixPose(p0, p1, sp)
            // arco de nado 3D entre capítulos: se acerca, gira el hocico y da un coletazo
            if (!reduced) {
              scene.pose.z += arc * (mobile ? 0.45 : 0.78)
              scene.pose.ry += arc * (i % 2 ? 0.36 : -0.36)
              scene.pose.energy = Math.min(1, scene.pose.energy + arc * 0.55)
            }
            if (id === 'pixel') scene.orbit = SPOT_ORBIT[SPOT_ORBIT.length - 1] * (1 - sp)
            if (id === 'juega') {
              scene.hide = sp; scene.pixelFade = 1 - sp
            }
            if (id === 'sabores') scene.hide = 1 - sp
            setLabel(p > 0.5 ? i : i - 1)
          },
        })
      }
      sec.querySelectorAll('[data-split="lines"]').forEach((el) => {
        const s = split(el, 'lines', 'lines')
        gsap.from(s.lines, { yPercent: 110, rotateZ: 1.5, duration: 1.15, ease: EASE.silk, stagger: 0.08, scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none reverse' } })
      })
      sec.querySelectorAll('.pill').forEach((el) => {
        if (i === 0) return
        gsap.from(el, { y: 18, scale: 0.92, autoAlpha: 0, duration: 0.8, ease: 'back.out(1.6)', scrollTrigger: { trigger: sec, start: 'top 80%', toggleActions: 'play none none reverse' } })
      })
      sec.querySelectorAll('[data-rise]').forEach((el) => {
        gsap.from(el, { y: 72, scale: 0.94, rotateX: 8, transformPerspective: 1000, autoAlpha: 0, duration: 1.25, ease: EASE.silk, scrollTrigger: { trigger: sec, start: 'top 64%', toggleActions: 'play none none reverse' } })
      })
      return sec
    }

    // ───────── 01 ESCRITORIO ─────────
    {
      const sec = chapter('inicio')
      const chars = gsap.utils.toArray<HTMLElement>('.hero-title .jl', sec)
      const intro = gsap.utils.toArray<HTMLElement>('[data-intro]', sec)
      const chrome = ['.menubar', '.dock']
      gsap.set(chars, { yPercent: 115 })
      gsap.set(intro, { y: 24, autoAlpha: 0 })
      gsap.set('.menubar', { yPercent: -120 })
      gsap.set('.dock', { yPercent: 160 })
      introTl = gsap.timeline({ paused: true })
        .to(scene, { reveal: 1, duration: 2.4, ease: EASE.float }, 0.2)
        .to(chars, { yPercent: 0, duration: 1.2, ease: EASE.silk, stagger: 0.022 }, 0.1)
        .to(intro, { y: 0, autoAlpha: 1, duration: 1.1, ease: EASE.silk, stagger: 0.07 }, 0.5)
        .to(chrome, { yPercent: 0, duration: 1, ease: EASE.silk, stagger: 0.1 }, 0.7)
      // escape: el ajolote vive recortado dentro de la ventana hasta que empiezas a bajar
      const win = sec.querySelector<HTMLElement>('.hero-win')!
      let escaped = false
      const escapeFx = () => {
        scene.poke++
        const r = win.getBoundingClientRect()
        for (let k = 0; k < 2; k++) {
          const ring = document.createElement('i')
          ring.className = 'escape-ring'
          Object.assign(ring.style, { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', width: r.width + 'px', height: r.height + 'px' })
          document.body.appendChild(ring)
          gsap.fromTo(ring, { scale: 1, autoAlpha: 0.9 }, { scale: 1.35 + k * 0.25, autoAlpha: 0, duration: 1.1 + k * 0.3, delay: k * 0.12, ease: 'power2.out', onComplete: () => ring.remove() })
        }
        gsap.fromTo(win, { scaleX: 1.03, scaleY: 0.97 }, { scaleX: 1, scaleY: 1, duration: 0.9, ease: 'elastic.out(1, 0.4)' })
      }
      ScrollTrigger.create({
        trigger: sec, start: 'top top', end: () => '+=' + window.innerHeight * 0.5,
        onUpdate: (self) => {
          const p = self.progress
          scene.clip = 1 - smooth(Math.min(1, Math.max(0, (p - 0.04) / 0.32)))
          scene.followW = 1 - smooth(Math.min(1, Math.max(0, (p - 0.06) / 0.7)))
          if (!escaped && p > 0.07) { escaped = true; escapeFx() }
          if (escaped && p < 0.02) escaped = false
        },
      })
      const out = { trigger: sec, start: 'top top', end: 'bottom top', scrub: true }
      gsap.to('.hero-copy', { yPercent: -35, ease: 'none', scrollTrigger: out })
          }

    // ───────── 02 CONÓCELO: carta holo + órbita + etiquetas ancladas ─────────
    {
      const sec = chapter('conocelo')
      const spots = gsap.utils.toArray<HTMLElement>('[data-spot]', sec)
      const svg = sec.querySelector<SVGGElement>('[data-spot-svg]')!
      const count = sec.querySelector('[data-spot-count]')
      const paths = spots.map(() => {
        const l = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        svg.appendChild(l)
        return l
      })
      const vis = spots.map(() => ({ v: 0 }))
      gsap.set(sec.querySelectorAll('[data-sl]'), { yPercent: 110 })
      let active = -1
      const setActive = (i: number) => {
        if (i === active) return
        active = i
        if (count) count.textContent = String(Math.max(i, 0) + 1).padStart(2, '0')
        spots.forEach((sp, k) => {
          const parts = sp.querySelectorAll('[data-sl]')
          if (k === i) {
            gsap.to(vis[k], { v: 1, duration: 0.9, ease: EASE.silk, overwrite: true })
            gsap.fromTo(parts, { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: EASE.silk, stagger: 0.06, overwrite: true })
                      } else {
            gsap.to(vis[k], { v: 0, duration: 0.4, ease: EASE.ink, overwrite: true })
            gsap.to(parts, { yPercent: -110, duration: 0.4, ease: EASE.ink, stagger: 0.03, overwrite: true })
          }
        })
      }
      const place = () => {
        if (active < 0) return
        const r = sec.getBoundingClientRect()
        if (r.bottom < 0 || r.top > window.innerHeight) return
        const w = window.innerWidth, hh = window.innerHeight
        spots.forEach((sp, k) => {
          const pr = world.project(sp.dataset.spot as AnchorKey)
          const dot = sp.querySelector<HTMLElement>('.spot-dot')!
          const card = sp.querySelector<HTMLElement>('.spot-card')!
          const v = vis[k].v
          const cx = mobile ? w * 0.05 : w * 0.72
          const cy = mobile ? hh - (card.offsetHeight || 135) - 72 : hh * 0.5
          const ax = pr.x - r.left, ay = pr.y - r.top
          dot.style.transform = `translate(${ax}px, ${ay}px) scale(${v * (pr.front ? 1 : 0.5)})`
          card.style.transform = `translate(${cx}px, ${cy - r.top}px) scale(${0.85 + v * 0.15})`
          card.style.opacity = String(v)
          card.style.visibility = v < 0.01 ? 'hidden' : 'visible'
          // flecha curva dibujada a mano: del punto a la pegatina
          const ex = mobile ? Math.min(Math.max(ax, w * 0.15), w * 0.85) : cx - 14
          const ey = mobile ? cy - r.top - 8 : cy - r.top + 26
          const tx = lerp(ax, ex, v), ty = lerp(ay, ey, v)
          const mx = (ax + tx) / 2, my = Math.min(ay, ty) - 60
          paths[k].setAttribute('d', `M${ax},${ay} Q${mx},${my} ${tx},${ty}`)
          paths[k].style.opacity = String(v * (pr.front ? 1 : 0.4))
        })
      }
      gsap.ticker.add(place)
      cleanups.push(() => gsap.ticker.remove(place))
      ScrollTrigger.create({
        ...pin(sec, '+=380%'),
        onUpdate: (self) => {
          const s = self.progress * SPOT_ORBIT.length
          const i = Math.min(SPOT_ORBIT.length - 1, Math.floor(s))
          const f = s - i
          const a = i === 0 ? -0.9 : SPOT_ORBIT[i - 1]
          scene.orbit = lerp(a, SPOT_ORBIT[i], hold(f, 0, 0.45))
          setActive(i)
        },
        onLeaveBack: () => { scene.orbit = 0; setActive(-1) },
      })
      gsap.from(sec.querySelector('.holo-wrap'), { y: 80, autoAlpha: 0, duration: 1.3, ease: EASE.silk, scrollTrigger: { trigger: sec, start: 'top 60%', toggleActions: 'play none none reverse' } })
    }

    // ───────── 03 MODO 8-BIT ─────────
    {
      const sec = chapter('pixel')
      const res = sec.querySelector<HTMLElement>('[data-res]')!
      const knob = sec.querySelector<HTMLElement>('[data-knob]')!
      const scan = sec.querySelector<HTMLElement>('[data-scan]')!
      const a = sec.querySelector('.px-a')!, b = sec.querySelector('.px-b')!
      const paint = () => {
        const p = scene.pixelA
        res.textContent = `${String(Math.round(100 - p * 88)).padStart(3, '0')}%`
        knob.style.left = `${(1 - p * 0.88) * 100}%`
        scan.style.opacity = String(p * 0.6)
      }
      const sa = split(a, 'lines,words,chars', 'lines'), sb = split(b, 'lines,words,chars', 'lines')
      gsap.set(sb.chars, { yPercent: 110 })
      gsap.timeline({ scrollTrigger: pin(sec, '+=260%'), onUpdate: paint })
        .from(sa.chars, { yPercent: 110, duration: 0.5, ease: 'steps(4)', stagger: 0.03 }, 0)
        .fromTo(scene, { pixelA: 0 }, { pixelA: 1, duration: 2.2, ease: 'power1.inOut', immediateRender: false }, 0.4)
        .to(sa.chars, { yPercent: -110, duration: 0.4, ease: 'steps(4)', stagger: 0.02 }, 1.5)
        .to(sb.chars, { yPercent: 0, duration: 0.5, ease: 'steps(4)', stagger: 0.03 }, 1.8)
        .to({}, { duration: 0.6 })
    }

    // ───────── 04 JUEGA ─────────
    chapter('juega')

    // ───────── 05 SABORES: scroll horizontal con coreografía por piel ─────────
    {
      const sec = chapter('sabores')
      const track = sec.querySelector<HTMLElement>('[data-skins-track]')!
      const barEl = sec.querySelector<HTMLElement>('[data-skins-bar]')
      const count = sec.querySelector<HTMLElement>('[data-skin-count]')
      const panels = gsap.utils.toArray<HTMLElement>('.flavor', sec)
      let shownIdx = 0
      const tween = gsap.to(track, {
        x: () => -(track.scrollWidth - window.innerWidth), ease: 'none',
        scrollTrigger: {
          ...pin(sec, '+=360%'), invalidateOnRefresh: true,
          onUpdate: (self) => {
            const s = self.progress * 3
            const i = Math.min(2, Math.floor(s)), f = s - i
            const e = hold(f, 0.25, 0.75)
            scene.colA = bg(SKINS[i].bg); scene.colB = bg(SKINS[i + 1].bg)
            scene.ink = e
            scene.origin = [1.3, i % 2 ? 0.9 : -0.9]
            scene.skinPos = i + e
            scene.turn = self.progress * Math.PI * 2
            const activeIdx = Math.round(i + e)
            if (barEl) {
              barEl.style.transform = `scaleX(${self.progress})`
              barEl.style.background = SKINS[activeIdx].gill
            }
            if (count && activeIdx !== shownIdx) {
              shownIdx = activeIdx
              count.textContent = '0' + (activeIdx + 1)
              gsap.fromTo(count, { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: 'back.out(1.8)', overwrite: true })
            }
          },
          onLeaveBack: () => { scene.skinPos = 0; scene.turn = 0; shownIdx = 0; if (count) count.textContent = '01' },
        },
      })
      panels.forEach((p, idx) => {
        const nameEl = p.querySelector<HTMLElement>('.flavor-name')!
        const kickerEl = p.querySelector<HTMLElement>('.flavor-kicker')!
        const factsEl = p.querySelector<HTMLElement>('.facts')!
        const rows = factsEl.querySelectorAll('.facts-row')
        const swatches = factsEl.querySelectorAll('.swatches i')
        const name = split(nameEl, 'lines,chars', 'lines')
        const trig = (start: string) => ({ trigger: p, containerAnimation: tween, start, toggleActions: 'play none none reverse' as const })
        if (idx > 0) {
          gsap.from(kickerEl, { x: 40, autoAlpha: 0, duration: 0.85, ease: EASE.silk, scrollTrigger: trig('left 74%') })
          gsap.from(name.chars, { yPercent: 115, rotateZ: 3.5, autoAlpha: 0, duration: 1.05, ease: 'back.out(1.3)', stagger: 0.035, scrollTrigger: trig('left 70%') })
          gsap.from(factsEl, { y: 54, scale: 0.92, rotateY: -9, transformPerspective: 900, autoAlpha: 0, duration: 1.0, ease: EASE.silk, scrollTrigger: trig('left 60%') })
          gsap.from(rows, { x: -16, autoAlpha: 0, duration: 0.65, ease: EASE.silk, stagger: 0.07, delay: 0.12, scrollTrigger: trig('left 60%') })
          gsap.from(swatches, { scale: 0, autoAlpha: 0, duration: 0.55, ease: 'back.out(2.2)', stagger: 0.08, delay: 0.22, scrollTrigger: trig('left 60%') })
        }
        // paralaje sutil del nombre al recorrer cada panel
        if (!mobile && !reduced) {
          gsap.fromTo(nameEl, { x: 70 }, { x: -70, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } })
        }
      })
    }

    // ───────── 06 SU DÍA: notificaciones que se apilan ─────────
    {
      const sec = chapter('dia')
      const notes = gsap.utils.toArray<HTMLElement>('.note', sec)
      gsap.set(notes, { yPercent: 140, scale: 0.92, rotate: -2.5, autoAlpha: 0 })
      const tl = gsap.timeline({ scrollTrigger: pin(sec, '+=300%') })
      notes.forEach((n, i) => {
        const t = i * 1
        tl.to(n, { yPercent: 0, scale: 1, autoAlpha: 1, rotate: 0, duration: 0.65, ease: 'back.out(1.4)' }, t)
        notes.slice(0, i).forEach((o, k) => {
          const depth = i - k
          tl.to(o, { y: -depth * 22, scale: 1 - depth * 0.06, filter: `saturate(${1 - depth * 0.15})`, duration: 0.6, ease: EASE.silk }, t)
        })
      })
      tl.to({}, { duration: 0.6 })
      // el ajolote se anima con cada aviso
      ScrollTrigger.create({ trigger: sec, start: 'top top', end: '+=300%', onUpdate: (s) => { const k = Math.floor(s.progress * 5); if (k !== (sec as HTMLElement & { _k?: number })._k) { (sec as HTMLElement & { _k?: number })._k = k; if (s.progress > 0.02) scene.poke++ } } })
    }

    // ───────── 07 AJUSTES ─────────
    chapter('ajustes')

    // ───────── 08 ADÓPTALO ─────────
    {
      const sec = chapter('adopta')
      ScrollTrigger.create({
        trigger: sec, start: 'top 10%', end: 'bottom bottom',
        onUpdate: (self) => {
          const t = smooth(self.progress)
          scene.pose.y = lerp(POSES.adopta.y, 2.6, t)
          scene.pose.my = lerp(POSES.adopta.my, 2.6, t)
        },
      })
      const mq = sec.querySelector<HTMLElement>('[data-marquee]')!
      const loop = gsap.to(mq, { xPercent: -50, duration: 22, ease: 'none', repeat: -1 })
      const vel = () => {
        const v = lenis ? lenis.velocity : 0
        loop.timeScale(1 + Math.min(6, Math.abs(v) * 0.15) * (v < 0 ? -1 : 1))
      }
      gsap.ticker.add(vel)
      cleanups.push(() => gsap.ticker.remove(vel))
      gsap.from(sec.querySelector('.adopt-box'), { y: 100, autoAlpha: 0, duration: 1.3, ease: EASE.silk, scrollTrigger: { trigger: sec, start: 'top 50%', toggleActions: 'play none none reverse' } })
      const word = split(sec.querySelector('.foot-word')!, 'chars', 'lines')
      gsap.from(word.chars, { yPercent: 110, duration: 1.3, ease: EASE.silk, stagger: 0.05, scrollTrigger: { trigger: '.foot', start: 'top 85%', toggleActions: 'play none none reverse' } })
    }
  })

  let rto = 0
  const onResize = () => { clearTimeout(rto); rto = window.setTimeout(() => ScrollTrigger.refresh(), 250) }
  window.addEventListener('resize', onResize)

  return {
    playIntro: () => { if (introTl) introTl.play(); else scene.reveal = 1 },
    destroy: () => { window.removeEventListener('resize', onResize); cleanups.forEach((f) => f()); ctx.revert() },
  }
}
