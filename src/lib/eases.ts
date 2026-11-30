import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'

gsap.registerPlugin(CustomEase)

/** Curvas propias: nada de ease genérico. */
export const EASE = {
  // salida larga y sedosa, tipo "expo" pero con cola más suave
  silk: CustomEase.create('axoSilk', 'M0,0 C0.16,0.84 0.2,1 1,1'),
  // entrada lenta, golpe final (tinta que se acumula)
  ink: CustomEase.create('axoInk', 'M0,0 C0.7,0 0.2,1 1,1'),
  // ligero rebote orgánico, como un ajolote al detenerse
  float: CustomEase.create('axoFloat', 'M0,0 C0.22,1.0 0.36,1.08 0.6,1.03 0.8,0.99 0.9,1 1,1'),
}

export const smooth = (x: number) => x * x * (3 - 2 * x)
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Ease con "reposo" en ambos extremos: la tinta tarda en arrancar y en asentarse. */
export const hold = (x: number, a = 0.12, b = 0.88) => smooth(clamp01((x - a) / (b - a)))
