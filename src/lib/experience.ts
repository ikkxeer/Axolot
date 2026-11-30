import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { EASE, hold, lerp, smooth } from './eases'
import { bg, SKINS, type BgName } from './palette'
import { scene, type Pose } from '../gl/state'

gsap.registerPlugin(ScrollTrigger, SplitText)

/** Dónde nada el ajolote en cada capítulo (coordenadas de pantalla, 1 = alto/2). */
const POSES: Record<string, Pose> = {
  inicio: { x: 0.52, y: 0.02, scale: 1.2, rx: 0.12, ry: -0.6, rz: 0, swim: 1 },
  manifiesto: { x: -1.25, y: -0.62, scale: 0.8, rx: 0.1, ry: -0.5, rz: 0.1, swim: 1 },
  anatomia: { x: 0.0, y: -0.04, scale: 1.5, rx: 0.1, ry: -0.6, rz: 0, swim: 0.7 },
  pixel: { x: 0.5, y: 0.02, scale: 1.3, rx: 0.12, ry: -0.6, rz: 0, swim: 0.9 },
  escritorio: { x: 0.45, y: -0.5, scale: 0.001, rx: 0.12, ry: -0.6, rz: 0, swim: 0.9 },
  pieles: { x: 0.55, y: 0.0, scale: 1.45, rx: 0.1, ry: -0.6, rz: 0, swim: 1 },
  cuidados: { x: -0.95, y: -0.12, scale: 1.05, rx: 0.12, ry: 0.55, rz: 0, swim: 1 },
  descarga: { x: 0.55, y: -0.12, scale: 0.95, rx: 0.12, ry: -0.6, rz: 0, swim: 1 },
}

/** Orígenes de la mancha de tinta en cada cambio de capítulo. */
const ORIGINS: [number, number][] = [
  [0.4, -1.1], [-1.2, 0.9], [1.3, 0.8], [-0.6, -1.0], [1.1, -0.9], [-1.4, -0.2], [0.8, 1.0], [-0.2, -1.2],
]

const poseKeys: (keyof Pose)[] = ['x', 'y', 'scale', 'rx', 'ry', 'rz', 'swim']
const mixPose = (a: Pose, b: Pose, t: number) => {
  for (const k of poseKeys) scene.pose[k] = lerp(a[k], b[k], t)
}

const CHAPTER_NAMES: Record<string, string> = {
  inicio: 'Hola', manifiesto: 'Manifiesto', anatomia: 'Anatomía', pixel: 'Píxel',
  escritorio: 'Escritorio', pieles: 'Pieles', cuidados: 'Cuidados', descarga: 'Descarga',
}

export interface Experience {
  playIntro: () => void
  destroy: () => void
}

export function initExperience(reduced: boolean): Experience {
  scene.reduced = reduced
  const mm = window.matchMedia('(max-width: 760px)').matches
  const secs = gsap.utils.toArray<HTMLElement>('[data-chapter]')
  const label = document.querySelector<HTMLElement>('[data-chapter-label]')
  const labelNum = document.querySelector<HTMLElement>('[data-chapter-num]')
  const progressBar = document.querySelector<HTMLElement>('[data-progress]')

  let introTl: gsap.core.Timeline | null = null

  const ctx = gsap.context(() => {
    // ───────── estado inicial ─────────
    const first = secs[0]
    scene.colA = bg(first.dataset.bg as BgName)
    scene.colB = scene.colA
    scene.ink = 0
    Object.assign(scene.pose, POSES.inicio)
    scene.spin = 0
    scene.spin2 = 0
    scene.pixelA = 0
    scene.pixelFade = 1
    scene.skinPos = 0

    let curLabel = -1
    const setLabel = (i: number) => {
      if (i === curLabel || !label) return
      curLabel = i
      const id = secs[i].id
      gsap.to(label, { yPercent: -100, duration: 0.35, ease: 'power2.in', onComplete: () => {
        label.textContent = CHAPTER_NAMES[id]
        if (labelNum) labelNum.textContent = String(i + 1).padStart(2, '0')
        gsap.fromTo(label, { yPercent: 100 }, { yPercent: 0, duration: 0.6, ease: EASE.silk })
      } })
    }

    // ───────── barra de progreso global ─────────
    if (progressBar) {
      gsap.to(progressBar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } })
    }

    // ───────── capítulos: tinta + pose + pixelado ─────────
    const boundary = (id: string) => {
      const sec = document.getElementById(id) as HTMLElement
      const i = secs.indexOf(sec)
      if (i > 0) {
        const prev = secs[i - 1]
        const from = (prev.dataset.bgOut ?? prev.dataset.bg) as BgName
        const to = sec.dataset.bg as BgName
        const pose0 = POSES[prev.id]
        const pose1 = POSES[sec.id]
        const pixelFade = sec.id === 'pieles'
        ScrollTrigger.create({
          id: 'at-' + sec.id,
          trigger: sec,
          start: 'top 90%',
          end: 'top 10%',
          onUpdate: (self) => {
            const p = reduced ? Math.round(self.progress) : self.progress
            scene.colA = bg(from)
            scene.colB = bg(to)
            scene.ink = hold(p, 0.08, 0.92)
            scene.origin = ORIGINS[i % ORIGINS.length]
            mixPose(pose0, pose1, smooth(p))
            if (pixelFade) scene.pixelFade = 1 - smooth(p)
            setLabel(p > 0.5 ? i : i - 1)
          },
        })
      } else {
        ScrollTrigger.create({ id: 'at-' + sec.id, trigger: sec, start: 'top top', end: 'top top' })
      }
      generic(sec)
    }

    const pinCfg = (sec: HTMLElement, len: string) => ({
      trigger: sec,
      start: 'top top',
      end: mm ? len.replace(/(\d+)%/, (_m, n) => `${Math.round(+n * 0.8)}%`) : len,
      pin: true,
      scrub: 0.7,
      anticipatePin: 1,
    })

    // ───────── textos: revelado por líneas ─────────
    const splitInstances: SplitText[] = []
    const mkSplit = (el: Element, type: string, mask?: 'lines' | 'words' | 'chars') => {
      const s = SplitText.create(el as HTMLElement, { type, mask, linesClass: 'sl-line', wordsClass: 'sl-word', charsClass: 'sl-char', maskClass: 'sl-mask' })
      splitInstances.push(s)
      return s
    }

    const generic = (sec: HTMLElement) => {
      if (reduced) return
      sec.querySelectorAll<HTMLElement>('[data-split="lines"]').forEach((el) => {
        const s = mkSplit(el, 'lines', 'lines')
        gsap.set(s.lines, { yPercent: 115 })
        gsap.to(s.lines, {
          yPercent: 0, duration: 1.5, ease: EASE.silk, stagger: 0.1,
          scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none reverse' },
        })
      })
      sec.querySelectorAll<HTMLElement>('[data-split="chars"]').forEach((el) => {
        const s = mkSplit(el, 'lines,chars', 'lines')
        gsap.set(s.chars, { yPercent: 118, rotate: 6 })
        gsap.to(s.chars, {
          yPercent: 0, rotate: 0, duration: 1.5, ease: EASE.silk, stagger: 0.035,
          scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none reverse' },
        })
      })
      // parallax multicapa: cada capa avanza a su propia velocidad
      sec.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
        const sp = parseFloat(el.dataset.parallax || '0.2')
        gsap.fromTo(el, { yPercent: -sp * 60 }, {
          yPercent: sp * 60, ease: 'none',
          scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true },
        })
      })
    }

    // ───────── 01 HERO ─────────
    {
      boundary('inicio')
      const hero = secs[0]
      const title = hero.querySelector<HTMLElement>('.hero-title')!
      const sub = hero.querySelector<HTMLElement>('.hero-sub')!
      const eyebrow = hero.querySelector<HTMLElement>('.hero-eyebrow')!
      const cue = hero.querySelector<HTMLElement>('.scroll-cue')!
      const nav = document.querySelector<HTMLElement>('.nav')
      if (!reduced) {
        const ts = mkSplit(title, 'lines,chars', 'lines')
        const ss = mkSplit(sub, 'lines', 'lines')
        gsap.set(ts.chars, { yPercent: 125, rotate: 7 })
        gsap.set(ss.lines, { yPercent: 115 })
        gsap.set([eyebrow, cue], { autoAlpha: 0, y: 14 })
        if (nav) gsap.set(nav, { yPercent: -120 })
        introTl = gsap.timeline({ paused: true })
          .to(ts.chars, { yPercent: 0, rotate: 0, duration: 1.9, ease: EASE.silk, stagger: 0.07 }, 0.1)
          .to(scene, { reveal: 1, duration: 2.6, ease: EASE.float }, 0.0)
          .to(ss.lines, { yPercent: 0, duration: 1.4, ease: EASE.silk, stagger: 0.1 }, 0.9)
          .to([eyebrow, cue], { autoAlpha: 1, y: 0, duration: 1.2, ease: EASE.silk, stagger: 0.12 }, 1.0)
          .add(() => { if (nav) gsap.to(nav, { yPercent: 0, duration: 1.2, ease: EASE.silk }) }, 0.8)
        // al salir: título y subtítulo se deslizan a distinto ritmo (profundidad)
        gsap.to(title, { yPercent: -38, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })
        gsap.to(sub, { yPercent: -90, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })
        gsap.to(cue, { autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: '+=180', scrub: true } })
      } else {
        scene.reveal = 1
      }
    }

    // ───────── 02 MANIFIESTO ─────────
    {
      boundary('manifiesto')
      const sec = document.getElementById('manifiesto')!
      const text = sec.querySelector<HTMLElement>('.manifesto-text')!
      if (!reduced) {
        const s = mkSplit(text, 'lines,words', 'lines')
        gsap.set(s.words, { yPercent: 112 })
        gsap.timeline({ scrollTrigger: pinCfg(sec, '+=140%') })
          .to(s.words, { yPercent: 0, ease: EASE.silk, duration: 1, stagger: 0.12 }, 0)
          .to({}, { duration: 0.6 })
      }
    }

    // ───────── 03 ANATOMÍA ─────────
    {
      boundary('anatomia')
      const sec = document.getElementById('anatomia')!
      const notes = gsap.utils.toArray<HTMLElement>('.note', sec)
      if (!reduced) {
        const tl = gsap.timeline({ scrollTrigger: pinCfg(sec, '+=340%') })
        tl.fromTo(scene, { spin: 0 }, { spin: Math.PI * 2, ease: 'none', duration: notes.length * 1.2 + 0.6, immediateRender: false }, 0)
        notes.forEach((n, i) => {
          const t0 = 0.3 + i * 1.2
          const body = n.querySelectorAll('.note-body > *')
          const line = n.querySelector('.note-line')
          gsap.set(body, { yPercent: 115 })
          gsap.set(n, { autoAlpha: 0 })
          gsap.set(line, { scaleX: 0 })
          tl.set(n, { autoAlpha: 1 }, t0)
            .to(line, { scaleX: 1, duration: 0.35, ease: EASE.silk }, t0)
            .to(body, { yPercent: 0, duration: 0.5, ease: EASE.silk, stagger: 0.07 }, t0 + 0.1)
            .to(body, { yPercent: -115, duration: 0.35, ease: EASE.ink, stagger: 0.04 }, t0 + 0.85)
            .to(line, { scaleX: 0, transformOrigin: 'right center', duration: 0.3, ease: EASE.ink }, t0 + 0.9)
            .set(n, { autoAlpha: 0 }, t0 + 1.2)
            .set(line, { transformOrigin: 'left center' }, t0 + 1.2)
        })
      } else {
        scene.spin = 0
      }
    }

    // ───────── 04 PÍXEL ─────────
    {
      boundary('pixel')
      const sec = document.getElementById('pixel')!
      const res = sec.querySelector<HTMLElement>('[data-res]')
      const bar = sec.querySelector<HTMLElement>('[data-bar]')
      const l1 = sec.querySelector<HTMLElement>('.px-l1')!
      const l2 = sec.querySelector<HTMLElement>('.px-l2')!
      const paint = () => {
        const p = scene.pixelA
        if (res) res.textContent = `${Math.round(100 - p * 88)}%`
        if (bar) bar.style.transform = `scaleX(${1 - p * 0.88})`
      }
      if (!reduced) {
        const a = mkSplit(l1, 'lines', 'lines')
        const b = mkSplit(l2, 'lines', 'lines')
        gsap.set(a.lines, { yPercent: 115 })
        gsap.set(b.lines, { yPercent: 115 })
        const tl = gsap.timeline({ scrollTrigger: pinCfg(sec, '+=260%'), onUpdate: paint })
        tl.to(a.lines, { yPercent: 0, duration: 0.7, ease: EASE.silk }, 0)
          .fromTo(scene, { pixelA: 0 }, { pixelA: 1, duration: 2.2, ease: 'power1.inOut', immediateRender: false }, 0.5)
          .to(a.lines, { yPercent: -115, duration: 0.6, ease: EASE.ink }, 1.5)
          .to(b.lines, { yPercent: 0, duration: 0.9, ease: EASE.silk }, 1.9)
          .to({}, { duration: 0.6 })
      } else {
        paint()
      }
    }

    // ───────── 05 ESCRITORIO ─────────
    {
      boundary('escritorio')
      const sec = document.getElementById('escritorio')!
      const walker = sec.querySelector<HTMLElement>('[data-walker]')!
      const sprite = walker.querySelector<HTMLElement>('.pixel-sprite')!
      const bubble = walker.querySelector<HTMLElement>('.bubble')!
      const bar = sec.querySelector<HTMLElement>('.taskbar')!
      const range = () => Math.max(0, bar.clientWidth - walker.clientWidth)
      const walk = gsap.timeline({ repeat: -1, paused: true })
      walk.set(sprite, { scaleX: 1 })
        .to(walker, { x: () => range(), duration: 22, ease: 'none' })
        .to({}, { duration: 2.4 })
        .set(sprite, { scaleX: -1 })
        .to(walker, { x: 0, duration: 22, ease: 'none' })
        .to({}, { duration: 1.6 })
      ScrollTrigger.create({ trigger: sec, start: 'top 80%', end: 'bottom top', onToggle: (s) => (s.isActive ? walk.play() : walk.pause()) })
      if (reduced) walk.pause(0)

      const pet = () => {
        gsap.fromTo(sprite, { y: 0 }, { y: -26, duration: 0.18, yoyo: true, repeat: 1, ease: 'steps(4)' })
        gsap.fromTo(bubble, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -18, duration: 1.4, ease: EASE.silk, delay: 0.3 })
        for (let i = 0; i < 3; i++) {
          const h = document.createElement('span')
          h.className = 'heart pixel'
          h.textContent = '♥'
          walker.appendChild(h)
          gsap.fromTo(h, { x: 10 + i * 14, y: 0, autoAlpha: 1, scale: 0.8 }, {
            y: -70 - i * 14, x: `+=${(i - 1) * 14}`, autoAlpha: 0, scale: 1.2, duration: 1.3, delay: i * 0.12, ease: 'steps(9)',
            onComplete: () => h.remove(),
          })
        }
      }
      walker.addEventListener('click', pet)
      gsap.set(bubble, { autoAlpha: 0 })
    }

    // ───────── 06 PIELES ─────────
    {
      boundary('pieles')
      const sec = document.getElementById('pieles')!
      const words = gsap.utils.toArray<HTMLElement>('.skin-word', sec)
      const latin = sec.querySelector<HTMLElement>('[data-latin]')!
      const ticks = gsap.utils.toArray<HTMLElement>('.skin-tick', sec)
      let active = 0
      const wordChars = words.map((w) => (reduced ? null : mkSplit(w, 'chars', undefined)))
      const show = (idx: number) => {
        if (idx === active) return
        const old = active
        active = idx
        if (!reduced) {
          gsap.to(wordChars[old]!.chars, { yPercent: -110, duration: 0.5, ease: EASE.ink, stagger: 0.025, overwrite: true })
          gsap.fromTo(wordChars[idx]!.chars, { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: EASE.silk, stagger: 0.04, delay: 0.18, overwrite: true })
        }
        latin.textContent = `${SKINS[idx].latin} · 0${idx + 1}/04`
        ticks.forEach((t, k) => t.classList.toggle('on', k === idx))
      }
      if (!reduced) {
        words.forEach((w, k) => { gsap.set(w, { autoAlpha: 1 }); gsap.set(wordChars[k]!.chars, { yPercent: k === 0 ? 0 : 110 }) })
        ScrollTrigger.create({
          ...pinCfg(sec, '+=420%'),
          onUpdate: (self) => {
            const s = self.progress * 3
            const i = Math.min(Math.floor(s), 2)
            const f = s - i
            const e = hold(f, 0.18, 0.82)
            scene.colA = bg(SKINS[i].bg)
            scene.colB = bg(SKINS[i + 1].bg)
            scene.ink = e
            scene.origin = ORIGINS[(i * 3 + 2) % ORIGINS.length]
            scene.skinPos = i + e
            scene.spin2 = 0.4 + self.progress * Math.PI * 2
            show(Math.round(i + e))
          },
        })
      }
      latin.textContent = `${SKINS[0].latin} · 01/04`
      ticks[0]?.classList.add('on')
    }

    // ───────── 07 CUIDADOS ─────────
    {
      boundary('cuidados')
      const sec = document.getElementById('cuidados')!
      const rows = gsap.utils.toArray<HTMLElement>('.row', sec)
      rows.forEach((row, i) => {
        const line = row.querySelector('.row-line')
        const bits = row.querySelectorAll('.row-n, h3, p')
        if (!reduced) {
          gsap.set(line, { scaleX: 0 })
          gsap.set(bits, { yPercent: 40, autoAlpha: 0 })
          gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 86%', toggleActions: 'play none none reverse' } })
            .to(line, { scaleX: 1, duration: 1.4, ease: EASE.silk }, 0)
            .to(bits, { yPercent: 0, autoAlpha: 1, duration: 1.1, ease: EASE.silk, stagger: 0.08 }, 0.1)
        }
        row.addEventListener('pointerenter', () => {
          gsap.to(scene, { skinPos: i, duration: 1, ease: EASE.silk, overwrite: 'auto' })
        })
      })
    }

    // ───────── 08 DESCARGA ─────────
    {
      boundary('descarga')
      const sec = document.getElementById('descarga')!
      const links = gsap.utils.toArray<HTMLElement>('.get-link', sec)
      if (!reduced) {
        gsap.set(links, { yPercent: 40, autoAlpha: 0 })
        gsap.to(links, { yPercent: 0, autoAlpha: 1, duration: 1.2, ease: EASE.silk, stagger: 0.1, scrollTrigger: { trigger: sec, start: 'top 55%', toggleActions: 'play none none reverse' } })
      }
    }

    ScrollTrigger.sort()
  })

  // Recalcular medidas de texto al cambiar el tamaño (las líneas cambian)
  let rto = 0
  const onResize = () => {
    clearTimeout(rto)
    rto = window.setTimeout(() => ScrollTrigger.refresh(), 250)
  }
  window.addEventListener('resize', onResize)

  return {
    playIntro: () => {
      if (introTl) introTl.play()
      else scene.reveal = 1
    },
    destroy: () => {
      window.removeEventListener('resize', onResize)
      ctx.revert()
    },
  }
}
