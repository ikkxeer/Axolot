import { useEffect, useRef } from 'react'
import { SW, SH, drawAxolotl } from '../sprite/axolotl'
import { SKINS } from '../lib/palette'

/** Sprite pixel art vivo, a 10 fps como un juego de 16 bits. */
export default function PixelSprite({ skin = 0, className = '', fps = 10 }: { skin?: number; className?: string; fps?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const ctx = c.getContext('2d')!
    let raf = 0
    let last = 0
    const start = performance.now()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 1000 / fps) return
      last = now
      ctx.clearRect(0, 0, SW, SH)
      drawAxolotl(ctx, 0, 0, 1, (now - start) / 1000, SKINS[skin])
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [skin, fps])
  return <canvas ref={ref} width={SW} height={SH} className={`pixel-sprite ${className}`} aria-hidden="true" />
}
