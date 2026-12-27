// The whole team as one cloth: one row for each colleague, the name beside it. For the wall, the web page or the anniversary.
// Upright, in mm.
import type { Colour } from './colour.ts'
import type { Layer, Look } from './design.ts'
import { art, box, logo, shape, text } from './parts.ts'
import type { Person } from './person.ts'

const DARK: Colour[] = ['deep', 'cream', 'spark', 'edge', 'mid'], BRIGHT: Colour[] = ['brand', 'onBrand', 'onBrand', 'deep', 'deep']

const TOP = 78, FOOT = 46, NAME = 0.32 // how much of its row a name fills
/** With fewer people there is no team to show, so the poster is not offered. */
export const POSTER_FROM = 3
// mm: so high a name has to be for somebody who stands in front of the poster
const PAPER = [['A3', 297, 420], ['A2', 420, 594], ['A1', 594, 841]] as const, READABLE = 2
type Named = Pick<Person, 'nameAr' | 'nameEn'>

/**
 * The smallest paper on which every name can be read: A3 up to 47 people, A2 up to 75, A1 up to 114. A larger team is shared
 * out evenly on sheets of A1.
 */
export function teamSheets(people: Named[]): { paper: 'A3' | 'A2' | 'A1'; looks: Look[] } {
  const holds = (tallest: number) => Math.floor(((tallest - TOP - FOOT) * NAME) / READABLE)
  const [paper, w, h] = PAPER.find(([, , h]) => people.length <= holds(h)) ?? PAPER[2]
  const sheets = Math.ceil(people.length / holds(h)), from = (sheet: number) => Math.round((sheet * people.length) / sheets)
  return { paper, looks: Array.from({ length: sheets }, (_, i) => teamCloth(people.slice(from(i), from(i + 1)), w, h)) }
}

// KB of one sheet of each paper, and how many more every row brings. Measured with 3 to 500 people, in Chrome and in the engine of Safari.
const WEIGHS = { A3: [100, 26], A2: [-280, 43.2], A1: [-1080, 57.3] } as const
const PACKED_BY_US = { A3: [52, 19.4], A2: [-55, 29], A1: [-640, 39.8] } as const
/** About how many bytes the poster will have. To make one only for this would hold up the page for a second. packed: see packsItself(). */
export function posterSize(people: Named[], packed: boolean): number {
  const { paper, looks: { length } } = teamSheets(people), [sheet, row] = (packed ? PACKED_BY_US : WEIGHS)[paper]
  return Math.round((sheet * length + row * people.length) * 1000)
}

/** A small team gets a shorter sheet, not thicker threads: a row is never taller than 24 mm. */
export function teamCloth(people: Named[], w = 297, tallest = 420): Look {
  const row = Math.min(24, (tallest - TOP - FOOT) / people.length)
  const h = Math.round(TOP + FOOT + row * people.length)
  const side = 53
  const wide = w - side * 2
  const rows = people.flatMap(({ nameAr, nameEn }, i): Layer[] => {
    const y = TOP + i * row, size = Math.min(4.4, row * NAME), beside = { stand: 'middle', align: 'end' } as const
    return [
      {
        ...art('band', 'band', '', [side, y, wide, row], '', { colors: i % 2 ? BRIGHT : DARK, sides: 1, cap: true }),
        of: [nameAr || nameEn || ''],
      },
      ...(nameAr ? [{ ...text('nameAr', '', [w - side + 4, y, side - 10, row], [], 'name', size, 'ink', beside), words: [nameAr] }] : []),
      ...(nameEn ? [{ ...text('nameEn', '', [6, y, side - 10, row], [], 'name', size * 0.94, 'ink', beside), words: [nameEn] }] : []),
    ]
  })
  return { id: 'cloth', kind: 'poster', w, h, layers: [
    shape('ground', '', [-3, -3, w + 6, h + 6], 'cream'),
    text('headingAr', '', [w / 2, 18, w / 2 - 14, 28], ['$headingAr'], 'poster', 22, 'brandText'),
    text('wishAr', '', [w / 2, 53, w / 2 - 14, 10], ['$wishAr'], 'text', 6, 'soft'),
    text('headingEn', '', [14, 18, w / 2 - 14, 28], ['$headingEn'], 'poster', 20, 'brandText'),
    text('wishEn', '', [14, 53, w / 2 - 14, 10], ['$wishEn'], 'text', 5.6, 'soft'),
    // Behind the rows, so no light line shows where two of them meet
    { id: 'cloth', kind: 'shape', box: box([side + 0.2, TOP + 0.2, wide - 0.4, row * people.length - 0.4]), fill: 'deep' },
    ...rows, logo('logo', [w / 2 - 24, h - 34, 48, 21], 'center'),
    text('officeAr', '!logo', [w / 2, h - 30, w / 2 - 14, 10], ['$officeAr'], 'name', 6.4, 'ink'),
    text('officeEn', '!logo', [14, h - 30, w / 2 - 14, 10], ['$officeEn'], 'name', 6, 'ink'),
  ] }
}
