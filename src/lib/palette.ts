export type RGB = [number, number, number]

export const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/** Paleta pastel única: la usan CSS, shaders y sprites para mantener la coherencia. */
export const PAL = {
  cream: '#FFF6EC',
  sky: '#D3E8F5',
  rose: '#FCDDE5',
  peach: '#FFE2CB',
  lavender: '#E4DBF6',
  mint: '#D3F0E4',
  plum: '#4A3B5C',
  plumSoft: '#7A6A8C',
  coral: '#E5849F',
} as const

export type BgName = 'cream' | 'sky' | 'rose' | 'peach' | 'lavender' | 'mint'

export interface Skin {
  id: string
  name: string
  latin: string
  body: string
  belly: string
  gill: string
  bg: BgName
}

export const SKINS: Skin[] = [
  { id: 'leucistic', name: 'Rosa', latin: 'Leucístico', body: '#F2A0B7', belly: '#FFE3EA', gill: '#DC6A8C', bg: 'rose' },
  { id: 'golden', name: 'Dorado', latin: 'Albino dorado', body: '#F4C170', belly: '#FFF0D2', gill: '#E58A58', bg: 'peach' },
  { id: 'lavender', name: 'Lavanda', latin: 'Axántico', body: '#B9A4E8', belly: '#EEE8FB', gill: '#8E72D2', bg: 'lavender' },
  { id: 'mint', name: 'Menta', latin: 'Mosaico', body: '#8FD6B9', belly: '#E4F7EF', gill: '#4FB394', bg: 'mint' },
]

export const bg = (n: BgName): RGB => hex(PAL[n])
