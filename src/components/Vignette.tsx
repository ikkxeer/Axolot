import { useEffect, useRef } from 'react'
import { drawAxolotl, SW, SH } from '../sprite/axolotl'
import { SKINS } from '../lib/palette'

export type Mode = 'eat' | 'sleep' | 'play' | 'explore'
const BG: Record<Mode, string> = { eat: '#FFE1C9', sleep: '#E3D9F7', play: '#F9D6DF', explore: '#CDEBE6' }

/** Viñeta pixel art que sigue al cursor sobre la lista de rituales. */
export default function Vignette({ mode }: { mode: Mode }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const m = useRef(mode)
  m.current = mode
  useEffect(() => {
    const c = ref.current!
    const ctx = c.getContext('2d')!
    const W = 96, H = 72
    let raf = 0, last = 0
    const t0 = performance.now()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 100) return
      last = now
      const t = (now - t0) / 1000
      const mode = m.current
      ctx.fillStyle = BG[mode]; ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = 'rgba(255,255,255,0.55)'
      for (let i = 0; i < 4; i++) ctx.fillRect((i * 29 + Math.round(t * 8)) % (W + 20) - 20, 8 + i * 13, 14, 1)
      ctx.fillStyle = '#F3D9C0'; ctx.fillRect(0, 60, W, 12)
      const skin = SKINS[mode === 'eat' ? 1 : mode === 'sleep' ? 2 : mode === 'play' ? 0 : 3]
      let x = (W - SW) / 2
      if (mode === 'explore') x = ((t * 14) % (W + SW)) - SW
      drawAxolotl(ctx, Math.round(x), 60 - SH + 3, 1, mode === 'sleep' ? t * 0.2 : t, skin, false, {
        eyesClosed: mode === 'sleep', mouthOpen: mode === 'eat' && Math.sin(t * 8) > 0, still: mode === 'sleep', happy: mode === 'play',
      })
      if (mode === 'eat') { ctx.fillStyle = '#C98A5A'; for (let i = 0; i < 3; i++) ctx.fillRect(70 + i * 4, 58 - ((i * 7 + Math.floor(t * 10)) % 4), 2, 2) }
      if (mode === 'sleep') { ctx.fillStyle = '#2F2542'; const z = Math.floor(t * 2) % 3; for (let i = 0; i <= z; i++) ctx.fillRect(64 + i * 6, 26 - i * 6, 4, 1) }
      if (mode === 'play') { ctx.fillStyle = '#FFFFFF'; for (let i = 0; i < 4; i++) ctx.fillRect(18 + i * 18, Math.round(40 - ((t * 20 + i * 11) % 36)), 3, 3) }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} width={96} height={72} className="vignette-canvas" />
}
