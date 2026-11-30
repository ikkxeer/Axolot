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
  { id: 'leucistic', name: 'Rosa', latin: 'Leucístico', note: 'El clásico. Piel casi translúcida, branquias de coral y ojos de tinta.', body: '#F9BCC9', belly: '#FFE7DF', gill: '#EE5D84', spots: 0.9, bg: 'blush' },
  { id: 'golden', name: 'Dorado', latin: 'Albino dorado', note: 'Mantequilla al sol. Brilla un poco más cuando trabajas de noche.', body: '#FAD39A', belly: '#FFF4DF', gill: '#F0855A', spots: 0.85, bg: 'butter' },
  { id: 'lavender', name: 'Lavanda', latin: 'Axántico', note: 'Un violeta suave, de atardecer. El favorito de quien se queda hasta tarde.', body: '#CDBCF4', belly: '#F4F0FF', gill: '#8E6AE0', spots: 0.85, bg: 'lilac' },
  { id: 'mint', name: 'Menta', latin: 'Mosaico', note: 'Fresco y moteado. Cada ejemplar tiene un patrón de pecas distinto.', body: '#AEE6D1', belly: '#EFFAF5', gill: '#33AE8C', spots: 0.9, bg: 'aqua' },
]

export const bg = (n: BgName): RGB => hex(PAL[n])
