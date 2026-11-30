export type RGB = [number, number, number]

export const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/**
 * Paleta "Chuche de estanque": pasteles con mucha luz, un chicle protagonista
 * y una mora oscura (no negro) para texto y contornos.
 */
export const PAL = {
  cream: '#FAF7F5', // base neutra cálida
  pink: '#FBEEF2', // tintes de capítulo: muy suaves
  lilac: '#F1EEFA',
  mint: '#ECF6F2',
  butter: '#FAF5E8',
  peach: '#FBF0EA',
  sky: '#EDF2F9',
  bubble: '#F7E4EC',
  night: '#15111A', // capítulos oscuros
  hot: '#E8467F', // rosa de marca (acento)
  grape: '#8C74E8',
  berry: '#1C1420', // tinta
  berrySoft: '#6B6170',
} as const

export type BgName = 'cream' | 'pink' | 'lilac' | 'mint' | 'butter' | 'peach' | 'sky' | 'bubble' | 'night'

export interface Skin {
  id: string
  name: string
  flavor: string
  latin: string
  note: string
  body: string
  belly: string
  gill: string
  spots: number
  bg: BgName
  facts: [string, string][]
}

export const SKINS: Skin[] = [
  {
    id: 'leucistic', name: 'Rosa', flavor: 'Piel 01', latin: 'Leucístico', bg: 'pink',
    note: 'La variante clásica: piel rosada casi translúcida y branquias de coral.',
    body: '#F7A4C1', belly: '#FDEBD5', gill: '#F45D91', spots: 1.0,
    facts: [['Variante', 'Leucística'], ['Tono', 'Rosa coral'], ['Contraste', 'Suave']],
  },
  {
    id: 'golden', name: 'Dorado', flavor: 'Piel 02', latin: 'Albino dorado', bg: 'butter',
    note: 'Tonos cálidos de miel que destacan sobre fondos oscuros.',
    body: '#FAD39A', belly: '#FFF4DF', gill: '#F0855A', spots: 0.85,
    facts: [['Variante', 'Albina dorada'], ['Tono', 'Miel'], ['Contraste', 'Alto']],
  },
  {
    id: 'lavender', name: 'Lavanda', flavor: 'Piel 03', latin: 'Axántico', bg: 'lilac',
    note: 'Un violeta discreto pensado para el modo oscuro y las jornadas largas.',
    body: '#CDBCF4', belly: '#F4F0FF', gill: '#8E6AE0', spots: 0.85,
    facts: [['Variante', 'Axántica'], ['Tono', 'Lavanda'], ['Contraste', 'Medio']],
  },
  {
    id: 'mint', name: 'Menta', flavor: 'Piel 04', latin: 'Mosaico', bg: 'mint',
    note: 'Moteado y fresco; cada copia genera su propio patrón de pecas.',
    body: '#AEE6D1', belly: '#EFFAF5', gill: '#33AE8C', spots: 0.9,
    facts: [['Variante', 'Mosaico'], ['Tono', 'Menta'], ['Contraste', 'Medio']],
  },
]

export const bg = (n: BgName): RGB => hex(PAL[n])
