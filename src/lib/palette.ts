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
  cream: '#FFF6F9', // leche de fresa: base
  pink: '#FFD3E3', // batido de fresa
  bubble: '#FF8EBF', // chicle: color principal
  hot: '#FF4F9A', // fucsia: solo acentos
  lilac: '#D9CCFF',
  grape: '#A98BFF',
  mint: '#BDF2DF',
  butter: '#FFEDA6',
  peach: '#FFC9AE',
  sky: '#CFE4FF',
  berry: '#3A1838', // tinta
  berrySoft: '#7B5277',
} as const

export type BgName = 'cream' | 'pink' | 'lilac' | 'mint' | 'butter' | 'peach' | 'sky' | 'bubble'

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
  facts: [string, number][]
}

export const SKINS: Skin[] = [
  {
    id: 'leucistic', name: 'Rosa', flavor: 'sabor fresa', latin: 'Leucístico', bg: 'pink',
    note: 'El clásico. Piel de batido, branquias de chicle y unos ojos que lo ven todo.',
    body: '#F8A9C2', belly: '#FFDFC9', gill: '#EA4E81', spots: 0.9,
    facts: [['Ternura', 100], ['Mimos', 92], ['Siestas', 70]],
  },
  {
    id: 'golden', name: 'Dorado', flavor: 'sabor mantequilla', latin: 'Albino dorado', bg: 'butter',
    note: 'Un caramelo al sol. Brilla un poco más cuando trabajas de noche.',
    body: '#FAD39A', belly: '#FFF4DF', gill: '#F0855A', spots: 0.85,
    facts: [['Ternura', 96], ['Brillo', 100], ['Siestas', 64]],
  },
  {
    id: 'lavender', name: 'Lavanda', flavor: 'sabor uva', latin: 'Axántico', bg: 'lilac',
    note: 'Violeta de atardecer. El compañero de quien se queda hasta tarde.',
    body: '#CDBCF4', belly: '#F4F0FF', gill: '#8E6AE0', spots: 0.85,
    facts: [['Ternura', 98], ['Calma', 100], ['Siestas', 88]],
  },
  {
    id: 'mint', name: 'Menta', flavor: 'sabor menta', latin: 'Mosaico', bg: 'mint',
    note: 'Fresco y moteado. No hay dos con las mismas pecas.',
    body: '#AEE6D1', belly: '#EFFAF5', gill: '#33AE8C', spots: 0.9,
    facts: [['Ternura', 97], ['Frescura', 100], ['Siestas', 58]],
  },
]

export const bg = (n: BgName): RGB => hex(PAL[n])
