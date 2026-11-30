import { useEffect, useRef } from 'react'
import { SW, SH, drawAxolotl, type SpriteOpts } from '../sprite/axolotl'
import { SKINS } from '../lib/palette'

/** Sprite pixel art vivo a 10 fps, como un juego de 16 bits. */
export default function PixelSprite({ skin = 0, className = '', fps = 10, opts }: { skin?: number; className?: string; fps?: number; opts?: SpriteOpts }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const o = useRef(opts)
  o.current = opts
  useEffect(() => {
    const c = ref.current!
    const ctx = c.getContext('2d')!
    let raf = 0, last = 0, visible = false
    const start = performance.now()
    const frameInterval = 1000 / fps
    const paint = (now: number) => {
      ctx.clearRect(0, 0, SW, SH)
      drawAxolotl(ctx, 0, 0, 1, (now - start) / 1000, SKINS[skin], false, o.current)
    }
    const loop = (now: number) => {
      if (!visible || document.hidden) { raf = 0; return }
      raf = requestAnimationFrame(loop)
      if (now - last < frameInterval) return
      last = now
      paint(now)
    }
    const sync = () => {
      if (visible && !document.hidden && !raf) raf = requestAnimationFrame(loop)
      else if ((!visible || document.hidden) && raf) { cancelAnimationFrame(raf); raf = 0 }
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync() })
    io.observe(c)
    document.addEventListener('visibilitychange', sync)
    paint(start)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [skin, fps])
  return <canvas ref={ref} width={SW} height={SH} className={`pixel-sprite ${className}`} aria-hidden="true" />
}
