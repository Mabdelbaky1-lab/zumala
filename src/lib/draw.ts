// Every drawing that a look can ask for. In: a box, words and colours. Out: outlines in the units of the page.
import { contrast, signOn, threads, warmed, type Palette } from './colour.ts'
import type { Layer, Shape } from './design.ts'
import type { Occasion } from './occasions.ts'
import { shapeOf, type Box, type Mark } from './page.ts'
import { picture } from './picture.ts'
import { daySign, lines, scene } from './scene.ts'
import { bare, hasArabic, shortName } from './text.ts'
import { letters, weave, wovenSign, type Sign } from './weave.ts'

/** Where the dark ground for the sender begins in a drawing that fills the greeting, as a share of the height. */
const FLOOR: Record<Shape, number> = { square: 0.805, chat: 0.8326, upright: 0.771 }

export function marksFor(
  layer: Layer & { kind: 'drawing' },
  box: Box,
  of: string,
  colours: string[] | undefined,
  palette: Palette,
  day: Occasion = 'fitr',
): Mark[] {
  const own = colours ?? threads(palette), floor = box.h * FLOOR[shapeOf(box)]
  switch (layer.draw) {
    case 'band': return weave(bare(of), box, own, layer)
    case 'cloth': return cloth(box, bare(of), SIGNS[day], own)
    case 'scene': return scene(day, box, floor, warmed(palette))
    case 'picture': return picture(day, box, floor, warmed(palette))
    case 'sign': return daySign(day, box, own[1] ? signOn(palette, own[1], own[0]) : own[0]!, own[1] ?? own[0]!)
    case 'lines': return lines(box, of, own[0]!)
    case 'strip': return [] // made of table cells, see below
  }
}

/** The day as a woven sign, for the cloth of the greeting. */
const SIGNS: Record<Occasion, Sign> = {
  ramadan: [
    '.......................',
    '...##.....###.....##...',
    '..##....#######....##..',
    '.##....#########....##.',
    '##....###########....##',
    '##....###########....##',
    '##....###########....##',
    '##....###########....##',
    '##....###########....##',
    '.##....#########....##.',
    '..##....#######....##..',
    '...##.....###.....##...',
    '.......................',
  ],
  fitr: [
    '...............',
    '...............',
    '#.............#',
    '##...........##',
    '##...........##',
    '###.........###',
    '###.........###',
    '.###.......###.',
    '.#####...#####.',
    '..###########..',
    '....#######....',
    '...............',
    '...............',
  ],
  adha: [
    '.......#.......',
    '.......#.......',
    '......###......',
    '.....##.##.....',
    '.....##.##.....',
    '....##...##....',
    '...###...###...',
    '...##..o..##...',
    '..##..ooo..##..',
    '.###..ooo..###.',
    '.##...ooo...##.',
    '###############',
    '###############',
  ],
  national: [
    '...............',
    '......ooo......',
    '.....ooooo.....',
    '....ooooooo....',
    '...............',
    '.......#.......',
    '.....#####.....',
    '..#.########...',
    '.###########.#.',
    '###############',
    '...............',
    '###.###.###.###',
    '...............',
  ],
  founding: [
    '.................',
    '.......###.......',
    '.......###.......',
    '.....#######.....',
    '.....#######.....',
    '...###########...',
    '...#####.#####...',
    '.######...######.',
    '.#####.....#####.',
    '#####.......#####',
    '#################',
    '.................',
    '#################',
  ],
}

/** A cloth: the day above and below, the name large in the middle. */
function cloth(box: Box, name: string, day: Sign, colours: string[]): Mark[] {
  const [ground, light, spark, edge] = colours as [string, string, string, string]
  const wide = box.h * 0.56
  const thin = (box.h - wide) / 2
  const spaced = day.map(row => '..' + row + '..')
  const part = (y: number, h: number): Box => ({ ...box, y: box.y + y, h })
  // The day stands on the company colour, and there not every thread can be seen.
  const sign = contrast(light, edge) < 2.2 ? ground : light, grain = contrast(spark, edge) < 1.6 ? sign : spark
  const inner = [edge, sign, grain, ground, ground]
  return [
    ...wovenSign(spaced, part(0, thin), inner, { sides: 1 }),
    ...weave(name, part(thin, wide), colours, { sides: 3 }),
    ...wovenSign(spaced, part(thin + wide, thin), inner, { sides: 1 }),
  ]
}

const MOST = 24 // cells. Each of them costs about 120 of the 10,000 characters that Gmail takes.
/**
 * For mail programs: the band as one row of coloured table cells, one for each letter. Letters with dots are the bright
 * ones; two of them side by side differ a little. A name can be as long as it wants, the mail cannot: of a long name the first
 * name and the family name are woven.
 */
export function strip(name: string, box: Box, colours: string[]): { box: Box; fill: string }[] {
  const whole = bare(name), short = letters(whole).length > MOST ? shortName(whole) : whole
  const all = letters(short).slice(0, MOST)
  const size = (letter: string) => (letter === ' ' ? 0.7 : 'اروزدذ'.includes(letter) ? 1 : 1.7)
  const sum = all.reduce((total, letter) => total + size(letter), 0)
  const [first, second, bright, space, bright2 = bright] = colours as [string, string, string, string, string?]
  let at = 0, plain = 0, dotted = 0
  return all.map(letter => {
    const from = Math.round((at / sum) * box.w), to = Math.round(((at += size(letter)) / sum) * box.w)
    const fill = letter === ' ' ? space
      : 'بتثجخذزشضظغفقنية'.includes(letter) ? [bright, bright2][dotted++ % 2]!
      : [first, second][plain++ % 2]!
    return { fill, box: { ...box, x: box.x + (hasArabic(name) ? box.w - to : from), w: to - from } }
  }).filter(cell => cell.box.w > 0)
}
