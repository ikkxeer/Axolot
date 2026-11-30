import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { EASE, hold, lerp, smooth } from './eases'
import { bg, SKINS, type BgName } from './palette'
import { lenis } from './smooth'
import { scene, type Pose } from '../three/state'
import type { World, AnchorKey } from '../three/World'
import { CHAPTERS } from '../components/Nav'

gsap.registerPlugin(ScrollTrigger, SplitText)

const P = (o: Partial<Pose>): Pose => ({ x: 0, y: 0, z: 0, ry: -0.75, rx: 0.08, rz: 0, s: 1, az: 0, el: 0.1, dist: 7, energy: 0.35, portrait: 0, ...o })

/** Encuadre de cada capítulo (escritorio 16:9; World lo adapta a vertical). */
const POSES: Record<string, Pose> = {
  inicio: P({ x: 0.25, y: -0.12, s: 1.08, portrait: 1, ry: -0.72, el: 0.11, energy: 0.22 }),
  manifiesto: P({ x: 2.05, y: -1.15, s: 0.62, ry: -1.15, rz: 0.08, energy: 0.75 }),
  anatomia: P({ x: -0.55, y: -0.1, s: 1.0, ry: -0.6, el: 0.16, dist: 6.4, energy: 0.18 }),
  pixel: P({ x: 1.0, y: -0.15, s: 1.02, energy: 0.4 }),
  escritorio: P({ x: 1.0, y: -0.6, s: 0.6, energy: 0.5 }),
  pieles: P({ x: 1.05, y: -0.08, s: 1.08, ry: -0.75, energy: 0.35 }),
  rituales: P({ x: -1.85, y: -0.78, s: 0.72, ry: -0.35, energy: 0.6 }),
  descarga: P({ x: 1.55, y: 0.72, s: 0.55, ry: -1.25, rz: 0.06, energy: 0.85 }),
}

const ORIGINS: [number, number][] = [[0.4, -1.1], [-1.3, 0.9], [1.3, 0.8], [-0.6, -1.0], [1.2, -0.9], [-1.4, -0.2], [0.8, 1.0], [-0.2, -1.2]]
const keys: (keyof Pose)[] = ['x', 'y', 'z', 'ry', 'rx', 'rz', 's', 'az', 'el', 'dist', 'energy', 'portrait']
const mixPose = (a: Pose, b: Pose, t: number) => { for (const k of keys) scene.pose[k] = lerp(a[k], b[k], t) }

/** Órbita de la cámara para cada etiqueta de Anatomía (rad). */
const SPOT_ORBIT = [-0.45, 0.25, 0.95, 1.95]

export interface Experience { playIntro: () => void; destroy: () => void }

export function initExperience(world: World, reduced: boolean): Experience {
  scene.reduced = reduced
  const mobile = window.matchMedia('(max-width: 760px)').matches
  const secs = gsap.utils.toArray<HTMLElement>('[data-chapter]')
  const label = document.querySelector<HTMLElement>('[data-chapter-label]')
  const labelNum = document.querySelector<HTMLElement>('[data-chapter-num]')
  let introTl: gsap.core.Timeline | null = null
  const cleanups: (() => void)[] = []

  const ctx = gsap.context(() => {
    scene.colA = bg('sky'); scene.colB = bg('sky'); scene.ink = 0
    Object.assign(scene.pose, POSES.inicio)
    Object.assign(scene, { orbit: 0, turn: 0, pixelA: 0, pixelFade: 1, skinPos: 0, hide: 0 })

    // nombre del capítulo en la barra superior
    let cur = -1
    const setLabel = (i: number) => {
      if (i === cur || !label) return
      cur = i
      gsap.to(label, { yPercent: -110, duration: 0.3, ease: 'power2.in', overwrite: true, onComplete: () => {
        label.textContent = CHAPTERS[i].label
        if (labelNum) labelNum.textContent = String(i + 1).padStart(2, '0')
        gsap.fromTo(label, { yPercent: 110 }, { yPercent: 0, duration: 0.6, ease: EASE.silk })
      } })
    }

    // progreso global + scroll para la deriva del plancton
    const bar = document.querySelector('[data-progress]')
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (s) => { scene.scroll = s.scroll() / window.innerHeight; if (bar) gsap.set(bar, { scaleX: s.progress }) },
    })

    const split = (el: Element, type: string, mask?: 'lines' | 'words' | 'chars') =>
      SplitText.create(el as HTMLElement, { type, mask, linesClass: 'sl-line', wordsClass: 'sl-word', charsClass: 'sl-char', maskClass: 'sl-mask' })

    const pin = (sec: HTMLElement, len: string) => ({
      trigger: sec, start: 'top top', pin: true, scrub: 0.8, anticipatePin: 1,
      end: mobile ? len.replace(/(\d+)%/, (_m, n) => `${Math.round(+n * 0.8)}%`) : len,
    })

    /** Frontera entre capítulos: la tinta repinta el fondo y la cámara cambia de encuadre. */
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
            const p = reduced ? Math.round(self.progress) : self.progress
            scene.colA = bg(from); scene.colB = bg(to)
            scene.ink = hold(p, 0.08, 0.92)
            scene.origin = ORIGINS[i % ORIGINS.length]
            mixPose(p0, p1, smooth(p))
            if (id === 'escritorio') { scene.hide = smooth(p); scene.pixelFade = 1 - smooth(p) }
            if (id === 'pieles') scene.hide = 1 - smooth(p)
            if (id === 'pixel') scene.orbit = SPOT_ORBIT[SPOT_ORBIT.length - 1] * (1 - smooth(p))
            setLabel(p > 0.5 ? i : i - 1)
          },
        })
      }
      if (reduced) return sec
      sec.querySelectorAll('[data-split="lines"]').forEach((el) => {
        const s = split(el, 'lines', 'lines')
        gsap.from(s.lines, { yPercent: 115, duration: 1.4, ease: EASE.silk, stagger: 0.1, scrollTrigger: { trigger: el, start: 'top 86%', toggleActions: 'play none none reverse' } })
      })
      return sec
    }

    // ───────── 01 HERO ─────────
    {
      const sec = chapter('inicio')
      const lines = gsap.utils.toArray<HTMLElement>('[data-hero-line]', sec)
      const intro = gsap.utils.toArray<HTMLElement>('[data-intro]', sec)
      const nav = document.querySelector('.nav')
      if (!reduced) {
        const chars = lines.map((l) => split(l, 'chars,words', 'lines').chars)
        gsap.set(chars.flat(), { yPercent: 120, rotate: 6 })
        gsap.set(intro, { yPercent: 60, autoAlpha: 0 })
        gsap.set(nav, { yPercent: -130 })
        introTl = gsap.timeline({ paused: true })
          .to(scene, { reveal: 1, duration: 2.8, ease: EASE.float }, 0)
          .to(chars[0], { yPercent: 0, rotate: 0, duration: 1.8, ease: EASE.silk, stagger: 0.05 }, 0.2)
          .to(chars[1], { yPercent: 0, rotate: 0, duration: 1.8, ease: EASE.silk, stagger: 0.035 }, 0.45)
          .to(intro, { yPercent: 0, autoAlpha: 1, duration: 1.3, ease: EASE.silk, stagger: 0.08 }, 1.0)
          .to(nav, { yPercent: 0, duration: 1.3, ease: EASE.silk }, 0.9)
        // al bajar, el titular se abre en dos y deja pasar al ajolote
        const out = { trigger: sec, start: 'top top', end: 'bottom top', scrub: true }
        gsap.to(lines[0], { xPercent: -18, yPercent: -40, ease: 'none', scrollTrigger: out })
        gsap.to(lines[1], { xPercent: 14, yPercent: -10, ease: 'none', scrollTrigger: out })
        gsap.to(sec.querySelector('.hero-foot'), { yPercent: -60, ease: 'none', scrollTrigger: out })
      } else scene.reveal = 1
    }

    // ───────── 02 MANIFIESTO ─────────
    {
      const sec = chapter('manifiesto')
      if (!reduced) {
        const s = split(sec.querySelector('.manifesto-text')!, 'lines,words', 'lines')
        gsap.set(s.words, { yPercent: 100, color: 'rgba(47,37,66,0.16)' })
        gsap.timeline({ scrollTrigger: pin(sec, '+=150%') })
          .to(s.words, { yPercent: 0, duration: 0.5, ease: EASE.silk, stagger: 0.06 }, 0)
          .to(s.words, { color: '#2F2542', duration: 0.6, ease: 'none', stagger: 0.06 }, 0.35)
          .from(sec.querySelector('.manifesto-sign'), { autoAlpha: 0, y: 20, duration: 0.5 }, '>-0.3')
          .to({}, { duration: 0.6 })
      }
    }

    // ───────── 03 ANATOMÍA: cámara en órbita + etiquetas ancladas al modelo ─────────
    {
      const sec = chapter('anatomia')
      const spots = gsap.utils.toArray<HTMLElement>('[data-spot]', sec)
      const svg = sec.querySelector<SVGGElement>('[data-spot-svg]')!
      const count = sec.querySelector('[data-spot-count]')
      const lines = spots.map(() => {
        const l = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        svg.appendChild(l)
        return l
      })
      const vis = spots.map(() => ({ v: 0 }))
      let active = -1
      const setActive = (i: number) => {
        if (i === active) return
        active = i
        if (count) count.textContent = String(i + 1).padStart(2, '0')
        spots.forEach((sp, k) => {
          const parts = sp.querySelectorAll('[data-sl]')
          if (k === i) {
            gsap.to(vis[k], { v: 1, duration: 0.9, ease: EASE.silk, overwrite: true })
            gsap.fromTo(parts, { yPercent: 110 }, { yPercent: 0, duration: 1, ease: EASE.silk, stagger: 0.07, overwrite: true })
          } else {
            gsap.to(vis[k], { v: 0, duration: 0.5, ease: EASE.ink, overwrite: true })
            gsap.to(parts, { yPercent: -110, duration: 0.45, ease: EASE.ink, stagger: 0.03, overwrite: true })
          }
        })
      }
      // posiciones de las etiquetas cada frame (siguen al 3D real)
      const place = () => {
        if (reduced || active < 0) return
        const r = sec.getBoundingClientRect()
        if (r.bottom < 0 || r.top > window.innerHeight) return
        const w = window.innerWidth
        spots.forEach((sp, k) => {
          const pr = world.project(sp.dataset.spot as AnchorKey)
          const dot = sp.querySelector<HTMLElement>('.spot-dot')!
          const card = sp.querySelector<HTMLElement>('.spot-card')!
          const v = reduced ? 1 : vis[k].v
          const hh = window.innerHeight
          const cx = mobile ? w * 0.06 : w * 0.7
          const cy = mobile ? hh * 0.68 : hh * 0.44
          dot.style.transform = `translate(${pr.x - r.left}px, ${pr.y - r.top}px) scale(${v * (pr.front ? 1 : 0.5)})`
          card.style.transform = `translate(${cx}px, ${cy - r.top}px)`
          const l = lines[k]
          const ex = mobile ? pr.x - r.left : cx - 18
          l.setAttribute('x1', String(pr.x - r.left)); l.setAttribute('y1', String(pr.y - r.top))
          const lx = lerp(pr.x - r.left, ex, v), ly = lerp(pr.y - r.top, mobile ? cy - r.top - 12 : cy - r.top + 34, v)
          l.setAttribute('x2', String(lx)); l.setAttribute('y2', String(ly))
          l.style.opacity = String(v * (pr.front ? 1 : 0.35))
        })
      }
      if (!reduced) gsap.set(sec.querySelectorAll('[data-sl]'), { yPercent: 110 })
      gsap.ticker.add(place)
      cleanups.push(() => gsap.ticker.remove(place))
      if (!reduced) {
        ScrollTrigger.create({
          ...pin(sec, '+=380%'),
          onUpdate: (self) => {
            const s = self.progress * SPOT_ORBIT.length
            const i = Math.min(SPOT_ORBIT.length - 1, Math.floor(s))
            const f = s - i
            const a = SPOT_ORBIT[Math.max(0, i - 1)], b = SPOT_ORBIT[i]
            scene.orbit = i === 0 ? lerp(-0.9, b, hold(f, 0, 0.45)) : lerp(a, b, hold(f, 0, 0.45))
            setActive(self.progress >= 0.999 ? SPOT_ORBIT.length - 1 : i)
          },
          onLeaveBack: () => { scene.orbit = 0; setActive(-1) },
        })
      } else setActive(0)
    }

    // ───────── 04 PÍXEL ─────────
    {
      const sec = chapter('pixel')
      const res = sec.querySelector<HTMLElement>('[data-res]')!
      const a = sec.querySelector('.px-a')!, b = sec.querySelector('.px-b')!
      const paint = () => { res.textContent = `${String(Math.round(100 - scene.pixelA * 88)).padStart(3, '0')}%` }
      if (!reduced) {
        const sa = split(a, 'lines', 'lines'), sb = split(b, 'lines', 'lines')
        gsap.set(sb.lines, { yPercent: 115 })
        gsap.timeline({ scrollTrigger: pin(sec, '+=260%'), onUpdate: paint })
          .from(sa.lines, { yPercent: 115, duration: 0.6, ease: EASE.silk, stagger: 0.1 }, 0)
          .fromTo(scene, { pixelA: 0 }, { pixelA: 1, duration: 2.2, ease: 'power1.inOut', immediateRender: false }, 0.4)
          .to(sa.lines, { yPercent: -115, duration: 0.5, ease: EASE.ink, stagger: 0.06 }, 1.4)
          .to(sb.lines, { yPercent: 0, duration: 0.8, ease: EASE.silk, stagger: 0.1 }, 1.8)
          .to({}, { duration: 0.6 })
      } else paint()
    }

    // ───────── 05 ESCRITORIO ─────────
    {
      const sec = chapter('escritorio')
      if (!reduced) {
        gsap.from(sec.querySelector('[data-rise]'), {
          yPercent: 18, clipPath: 'inset(30% 12% 30% 12% round 28px)', duration: 1.6, ease: EASE.silk,
          scrollTrigger: { trigger: sec, start: 'top 55%', toggleActions: 'play none none reverse' },
        })
      }
    }

    // ───────── 06 PIELES: scroll horizontal ─────────
    {
      const sec = chapter('pieles')
      const track = sec.querySelector<HTMLElement>('[data-skins-track]')!
      const barEl = sec.querySelector('[data-skins-bar]')
      const count = sec.querySelector('[data-skin-count]')
      const panels = gsap.utils.toArray<HTMLElement>('.skin-panel', sec)
      if (!reduced) {
        const dist = () => track.scrollWidth - window.innerWidth
        const tween = gsap.to(track, {
          x: () => -dist(), ease: 'none',
          scrollTrigger: {
            ...pin(sec, '+=360%'), invalidateOnRefresh: true,
            onUpdate: (self) => {
              const s = self.progress * 3
              const i = Math.min(2, Math.floor(s)), f = s - i
              const e = hold(f, 0.25, 0.75)
              scene.colA = bg(SKINS[i].bg); scene.colB = bg(SKINS[i + 1].bg)
              scene.ink = e
              scene.origin = [1.2, (i % 2 ? 0.9 : -0.9)]
              scene.skinPos = i + e
              scene.turn = self.progress * Math.PI * 2
              if (barEl) gsap.set(barEl, { scaleX: self.progress })
              if (count) count.textContent = '0' + (Math.round(i + e) + 1)
            },
            onLeaveBack: () => { scene.skinPos = 0; scene.turn = 0 },
          },
        })
        panels.forEach((p) => {
          const name = split(p.querySelector('.skin-name')!, 'chars', 'chars')
          gsap.from(name.chars, {
            yPercent: 110, duration: 1, ease: EASE.silk, stagger: 0.04,
            scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left 70%', toggleActions: 'play none none reverse' },
          })
          gsap.from(p.querySelector('.skin-info'), {
            y: 40, autoAlpha: 0, duration: 1, ease: EASE.silk,
            scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left 55%', toggleActions: 'play none none reverse' },
          })
        })
      }
    }

    // ───────── 07 RITUALES ─────────
    {
      const sec = chapter('rituales')
      if (!reduced) {
        gsap.utils.toArray<HTMLElement>('.ritual', sec).forEach((row) => {
          gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 88%', toggleActions: 'play none none reverse' } })
            .from(row.querySelector('.ritual-line'), { scaleX: 0, duration: 1.4, ease: EASE.silk }, 0)
            .from(row.querySelectorAll('.ritual-h, .ritual-t span, .ritual-p'), { yPercent: 60, autoAlpha: 0, duration: 1.1, ease: EASE.silk, stagger: 0.08 }, 0.1)
        })
      }
      gsap.utils.toArray<HTMLElement>('.ritual', sec).forEach((row, i) => {
        row.addEventListener('pointerenter', () => gsap.to(scene, { skinPos: i, duration: 1, ease: EASE.silk, overwrite: 'auto' }))
      })
    }

    // ───────── 08 DESCARGA ─────────
    {
      const sec = chapter('descarga')
      // despedida: el ajolote sube nadando y deja el pie de página al logotipo
      ScrollTrigger.create({
        trigger: sec, start: 'top 10%', end: 'bottom bottom',
        onUpdate: (self) => { scene.pose.y = lerp(POSES.descarga.y, 2.8, smooth(self.progress)); scene.pose.x = lerp(POSES.descarga.x, 0.4, self.progress) },
      })
      const mq = sec.querySelector<HTMLElement>('[data-marquee]')!
      const loop = gsap.to(mq, { xPercent: -50, duration: 28, ease: 'none', repeat: -1 })
      if (reduced) loop.pause()
      // la marquesina acelera con la velocidad del scroll
      const vel = () => {
        const v = lenis ? lenis.velocity : 0
        loop.timeScale(1 + Math.min(6, Math.abs(v) * 0.15) * (v < 0 ? -1 : 1))
      }
      gsap.ticker.add(vel)
      cleanups.push(() => gsap.ticker.remove(vel))
      if (!reduced) {
        gsap.from(sec.querySelectorAll('.get-card'), { y: 80, autoAlpha: 0, duration: 1.3, ease: EASE.silk, stagger: 0.1, scrollTrigger: { trigger: sec, start: 'top 45%', toggleActions: 'play none none reverse' } })
        const word = split(sec.querySelector('.foot-word')!, 'chars', 'lines')
        gsap.from(word.chars, { yPercent: 100, duration: 1.4, ease: EASE.silk, stagger: 0.05, scrollTrigger: { trigger: '.foot', start: 'top 80%', toggleActions: 'play none none reverse' } })
      }
      // botones magnéticos
      sec.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
        const qx = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' })
        const qy = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' })
        const mv = (e: PointerEvent) => { const r = el.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * 0.18); qy((e.clientY - r.top - r.height / 2) * 0.25) }
        const lv = () => { qx(0); qy(0) }
        el.addEventListener('pointermove', mv); el.addEventListener('pointerleave', lv)
        cleanups.push(() => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerleave', lv) })
      })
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
