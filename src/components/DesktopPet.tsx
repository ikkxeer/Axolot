import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { SW, SH, drawAxolotl } from '../sprite/axolotl'
import { SKINS } from '../lib/palette'
import { scene } from '../three/state'

const LINES = ['¿Una pausa corta?', '¡Sigue así!', 'Me gusta tu escritorio', 'Bebe un poco de agua', 'Aquí estoy', '¡Hola!']

type Mode = 'hidden' | 'walk' | 'idle' | 'sleep'

/**
 * Axo de escritorio: tras convertirse en píxeles, el sprite cae a la parte baja de la
 * pantalla y se queda a vivir ahí, como en la app. Camina, salta al Dock, se duerme
 * si no haces nada y reacciona al scroll y a los clics.
 */
export default function DesktopPet() {
  const wrap = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const bubble = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = wrap.current!, c = cv.current!
    const ctx = c.getContext('2d')!
    const small = window.matchMedia('(max-width: 760px)').matches
    const S = small ? 2.2 : 3
    const PW = SW * S, PH = SH * S
    c.style.width = PW + 'px'
    c.style.height = PH + 'px'

    const st = { mode: 'hidden' as Mode, x: 0, y: 0, vy: 0, dir: 1, tx: 0, wait: 0, t: 0, happy: 0, onGround: false, shown: 0, lastSay: 0, hopCd: 0 }
    let raf = 0, last = performance.now(), drawAcc = 0
    let bubbleTw: gsap.core.Timeline | null = null

    const say = (text: string) => {
      const b = bubble.current!
      b.textContent = text
      bubbleTw?.kill()
      bubbleTw = gsap.timeline()
        .fromTo(b, { autoAlpha: 0, y: 6, scale: 0.9 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.35, ease: 'back.out(2)' })
        .to(b, { autoAlpha: 0, y: -4, duration: 0.3, delay: 2.4 })
    }
    const onSay = (e: Event) => { if (st.mode !== 'hidden') say((e as CustomEvent<string>).detail) }
    window.addEventListener('axo:say', onSay)

    const dockRect = () => document.querySelector('.dock')?.getBoundingClientRect()
    const ground = (cx: number) => {
      const d = dockRect()
      if (d && cx > d.left + 10 && cx < d.right - 10) return d.top + 3
      return window.innerHeight - (small ? 8 : 10)
    }
    const newTarget = () => { st.tx = 16 + Math.random() * (window.innerWidth - PW - 32); st.mode = 'walk' }

    const spawn = () => {
      st.x = Math.min(window.innerWidth - PW - 16, Math.max(16, scene.petFrom[0] - PW / 2))
      st.y = Math.min(window.innerHeight * 0.75, scene.petFrom[1])
      st.vy = -340
      st.onGround = false
      st.mode = 'idle'
      st.wait = 1.2
      gsap.fromTo(el, { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' })
      setTimeout(() => say('¡Ahora vivo aquí abajo!'), 700)
    }
    const despawn = () => {
      st.mode = 'hidden'
      bubbleTw?.kill()
      gsap.to(el, { autoAlpha: 0, scale: 0.4, y: '-=40', duration: 0.4, ease: 'power2.in' })
    }

    const hop = (v = 380) => { if (st.onGround) { st.vy = -v; st.onGround = false } }

    const click = () => {
      if (st.mode === 'hidden') return
      st.happy = 1.4
      scene.poke++
      if (st.mode === 'sleep') { st.mode = 'idle'; st.wait = 1 }
      hop(360)
      say(LINES[Math.floor(Math.random() * LINES.length)])
      for (let i = 0; i < 3; i++) {
        const h = document.createElement('i')
        h.className = 'pet-heart'
        el.appendChild(h)
        gsap.fromTo(h, { x: PW / 2 + (i - 1) * 16, y: 10, autoAlpha: 1, scale: 0.6 },
          { y: -50 - i * 12, x: `+=${(i - 1) * 10}`, autoAlpha: 0, scale: 1.1, duration: 1.1, delay: i * 0.1, ease: 'power2.out', onComplete: () => h.remove() })
      }
    }
    c.addEventListener('pointerdown', click)

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      // aparecer / desaparecer según el capítulo
      if (scene.pet && st.shown === 0) { st.shown = 1; spawn() }
      if (!scene.pet && st.shown === 1) { st.shown = 0; despawn() }
      if (st.mode === 'hidden') return
      st.t += dt

      // reacciones
      const idle = (performance.now() - scene.lastInput) / 1000
      if (idle > 15 && st.mode !== 'sleep' && st.onGround) { st.mode = 'sleep'; el.dataset.mode = 'sleep' }
      if (idle < 1 && st.mode === 'sleep') { st.mode = 'idle'; st.wait = 0.8; el.dataset.mode = '' }
      st.hopCd = Math.max(0, st.hopCd - dt)
      if (scene.scrollSpeed > 40 && st.mode !== 'sleep' && st.hopCd <= 0 && st.onGround) {
        hop(420); st.hopCd = 1.6
        if (now - st.lastSay > 6000) { st.lastSay = now; say('¡Uy, qué rápido!') }
      }
      st.happy = Math.max(0, st.happy - dt)

      // paseo
      if (st.mode === 'walk') {
        const d = st.tx - st.x
        if (Math.abs(d) < 2) { st.mode = 'idle'; st.wait = 1.5 + Math.random() * 3 }
        else { st.dir = Math.sign(d); st.x += Math.sign(d) * Math.min(Math.abs(d), dt * 58) }
      } else if (st.mode === 'idle') {
        st.wait -= dt
        if (st.wait <= 0 && st.onGround) newTarget()
      }
      st.x = Math.min(window.innerWidth - PW - 8, Math.max(8, st.x))

      // física: gravedad, saltar al Dock y bajar de él
      const g = ground(st.x + PW / 2)
      if (st.onGround && g < st.y - 2) { st.vy = -Math.sqrt(2 * 2200 * (st.y - g + 22)); st.onGround = false }
      if (st.onGround && g > st.y + 2) st.onGround = false
      if (!st.onGround) {
        st.vy += 2200 * dt
        st.y += st.vy * dt
        if (st.y >= g && st.vy > 0) {
          st.y = g; st.vy = 0; st.onGround = true
          gsap.fromTo(c, { scaleY: 0.82, scaleX: 1.12 }, { scaleY: 1, scaleX: 1, duration: 0.35, ease: 'back.out(3)', transformOrigin: '50% 100%' })
        }
      } else st.y = g

      el.style.transform = `translate3d(${st.x}px, ${st.y - PH}px, 0)`

      // dibujo a 12 fps, como un sprite de verdad
      drawAcc += dt
      if (drawAcc > 1 / 12) {
        drawAcc = 0
        ctx.clearRect(0, 0, SW, SH)
        const skin = SKINS[Math.max(0, Math.min(SKINS.length - 1, Math.round(scene.skinPos)))]
        const sleeping = st.mode === 'sleep'
        drawAxolotl(ctx, 0, 0, 1, sleeping ? st.t * 0.2 : st.mode === 'walk' || !st.onGround ? st.t : st.t * 0.35, skin, st.dir < 0, {
          eyesClosed: sleeping, still: sleeping || st.mode === 'idle', happy: st.happy > 0, mouthOpen: !st.onGround && st.vy < 0,
        })
      }
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('axo:say', onSay)
      c.removeEventListener('pointerdown', click)
    }
  }, [])

  return (
    <div ref={wrap} className="pet" aria-hidden="true">
      <span ref={bubble} className="pet-bubble" />
      <span className="pet-z">z<i>z</i></span>
      <canvas ref={cv} width={SW} height={SH} className="pet-canvas" />
    </div>
  )
}
