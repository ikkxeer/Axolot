export type RGB = [number, number, number]

export const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/** Paleta única (CSS, shaders, sprites). Pasteles con un ciruela profundo para la tinta. */
export const PAL = {
  milk: '#FBF5EE',
  sky: '#D6E6F7',
  aqua: '#CDEBE6',
  blush: '#F9D6DF',
  peach: '#FFE1C9',
  butter: '#FBEFC9',
  lilac: '#E3D9F7',
  ink: '#2F2542',
  inkSoft: '#6B5E80',
  coral: '#EE7F9E',
} as const

export type BgName = 'milk' | 'sky' | 'aqua' | 'blush' | 'peach' | 'butter' | 'lilac'

export interface Skin {
  id: string
  name: string
  latin: string
  note: string
  body: string
  belly: string
  gill: string
  spots: number
  bg: BgName
}

export const SKINS: Skin[] = [
  { id: 'leucistic', name: 'Rosa', latin: 'Leucístico', note: 'El clásico. Piel casi translúcida, branquias de coral y ojos de tinta.', body: '#F4A6BC', belly: '#FFE6EC', gill: '#E0668C', spots: 0.1, bg: 'blush' },
  { id: 'golden', name: 'Dorado', latin: 'Albino dorado', note: 'Mantequilla al sol. Brilla un poco más cuando trabajas de noche.', body: '#F6C377', belly: '#FFF1D6', gill: '#EE8A5C', spots: 0.22, bg: 'butter' },
  { id: 'lavender', name: 'Lavanda', latin: 'Axántico', note: 'Un violeta suave, de atardecer. El favorito de quien se queda hasta tarde.', body: '#B9A2EC', belly: '#F0EAFD', gill: '#8A6AD8', spots: 0.35, bg: 'lilac' },
  { id: 'mint', name: 'Menta', latin: 'Mosaico', note: 'Fresco y moteado. Cada ejemplar tiene un patrón de pecas distinto.', body: '#8ED8BD', belly: '#E6F8F0', gill: '#3FAF8F', spots: 0.55, bg: 'aqua' },
]

export const bg = (n: BgName): RGB => hex(PAL[n])
