// A name as a woven band. One sign for each letter; the letter's dots stay where they are, above or below.
// Same name, same band, on every card, greeting and certificate. Inspired by the bands of Sadu weaving, not a copy of any piece.
import type { Box, Mark } from './page.ts'
import { hasArabic } from './text.ts'

/** 13 rows each, and the same from left and right, so a band has no wrong way round. '#': thread of the sign, 'o': grains (the dots). */
const POLE = ['#####', '#####', '.###.', '.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.', '.###.', '#####', '#####']
const CUP = [
  '.............',
  '#...........#',
  '##.........##',
  '###.......###',
  '####.....####',
  '.####...####.',
  '..####.####..',
  '...#######...',
  '....#####....',
  '.....###.....',
  '......#......',
  '.............',
  '.............',
]
const BOW = [
  '.............',
  '#...........#',
  '##.........##',
  '###.......###',
  '####.....####',
  '#####...#####',
  '#############',
  '#####...#####',
  '####.....####',
  '###.......###',
  '##.........##',
  '#...........#',
  '.............',
]
const HILL = [
  '.........',
  '.........',
  '.........',
  '....#....',
  '....#....',
  '...###...',
  '...###...',
  '..#####..',
  '..#####..',
  '.#######.',
  '.#######.',
  '#########',
  '.........',
]
const TEETH = [
  '.............',
  '#############',
  '.............',
  '.............',
  '..#...#...#..',
  '.###.###.###.',
  '#############',
  '.###.###.###.',
  '..#...#...#..',
  '.............',
  '.............',
  '#############',
  '.............',
]
const RING = [
  '...........',
  '...........',
  '.....#.....',
  '....###....',
  '...##.##...',
  '..##...##..',
  '.##.....##.',
  '##.......##',
  '.##.....##.',
  '..##...##..',
  '...##.##...',
  '....###....',
  '.....#.....',
]
const MAST = [
  '.....#.....',
  '.....#.....',
  '.....#.....',
  '....###....',
  '...##.##...',
  '..##...##..',
  '.##..#..##.',
  '##...#...##',
  '.##..#..##.',
  '..##...##..',
  '...##.##...',
  '....###....',
  '.....#.....',
]
const CROSSING = [
  '.............',
  '##.........##',
  '###.......###',
  '.###.....###.',
  '..###...###..',
  '...###.###...',
  '....#####....',
  '...###.###...',
  '..###...###..',
  '.###.....###.',
  '###.......###',
  '##.........##',
  '.............',
]
const DATE = [
  '.........',
  '.........',
  '.........',
  '....#....',
  '...###...',
  '..#####..',
  '.#######.',
  '#########',
  '.#######.',
  '..#####..',
  '...###...',
  '....#....',
  '.........',
]
const LOOM = [
  '###.....###',
  '.##.....##.',
  '.#########.',
  '.##.....##.',
  '.##.###.##.',
  '.##.....##.',
  '.##.###.##.',
  '.##.....##.',
  '.##.###.##.',
  '.##.....##.',
  '.#########.',
  '.##.....##.',
  '###.....###',
]
const SHOOT = [
  '.....#.....',
  '.....#.....',
  '.....#.....',
  '#....#....#',
  '##...#...##',
  '###..#..###',
  '.###.#.###.',
  '..#######..',
  '...#####...',
  '....###....',
  '.....#.....',
  '....###....',
  '...#####...',
]
const EYE = [
  '......#......',
  '.....###.....',
  '....##.##....',
  '...##.#.##...',
  '..##.###.##..',
  '.##.#####.##.',
  '##.#######.##',
  '.##.#####.##.',
  '..##.###.##..',
  '...##.#.##...',
  '....##.##....',
  '.....###.....',
  '......#......',
]
const KNOT = [
  '.........',
  '#########',
  '.........',
  '....#....',
  '...###...',
  '..##.##..',
  '.##...##.',
  '..##.##..',
  '...###...',
  '....#....',
  '.........',
  '#########',
  '.........',
]
const TWINS = [
  '...#...',
  '..###..',
  '.#####.',
  '#######',
  '.#####.',
  '..###..',
  '...#...',
  '..###..',
  '.#####.',
  '#######',
  '.#####.',
  '..###..',
  '...#...',
]

export type Sign = string[]
const flip = (s: Sign): Sign => s.toReversed()
/** Puts 1 to 3 grains into a sign, starting at a row. One: ooo, two: oo.oo, three: two over one. */
const grains = (s: Sign, n: 0 | 1 | 2 | 3, row: number): Sign => {
  const put = (r: string, g: string) => {
    const at = (r.length - g.length) / 2
    return r.slice(0, at) + [...g].map((c, i) => (c === 'o' ? c : r[at + i])).join('') + r.slice(at + g.length)
  }
  const rows = n === 1 ? ['ooo', 'ooo'] : n === 2 ? ['oo.oo', 'oo.oo'] : n === 3 ? ['oo.oo', 'oo.oo', 'o'] : []
  return s.map((r, i) => (rows[i - row] ? put(r, rows[i - row]!) : r))
}
const dotted = (s: Sign): Sign => s.map((r, i) => (i < 2 ? 'ooo.ooo.ooo'.padStart(12, '.').padEnd(13, '.') : i < 4 ? '.'.repeat(13) : r))
const corners = (s: Sign, top: number): Sign => s.map((r, i) => (i === top || i === top + 1 ? 'oo' + r.slice(2, -2) + 'oo' : r))
const low = (s: Sign): Sign => ['.........', '.........', '.........', ...s.slice(3)]
const LETTERS: Record<string, Sign> = {
  ا: POLE,
  ب: flip(grains(CUP, 1, 1)),
  ي: flip(grains(CUP, 2, 1)),
  ى: flip(CUP),
  ن: grains(CUP, 1, 1),
  ت: grains(CUP, 2, 1),
  ث: grains(CUP, 3, 1),
  ح: BOW,
  ج: flip(grains(BOW, 1, 1)),
  خ: grains(BOW, 1, 1),
  د: HILL,
  ذ: grains(HILL, 1, 0),
  ر: flip(HILL),
  ز: grains(low(flip(HILL).map((_, i, a) => a[i - 2] ?? '')), 1, 0),
  س: TEETH,
  ش: dotted(TEETH),
  ص: RING,
  ض: grains(RING, 1, 0),
  ط: MAST,
  ظ: corners(MAST, 1),
  ع: CROSSING,
  غ: grains(CROSSING, 1, 1),
  ف: grains(DATE, 1, 0),
  ق: grains(DATE, 2, 0),
  ك: LOOM,
  ل: SHOOT,
  م: KNOT,
  ه: EYE,
  ة: corners(EYE, 0),
  و: TWINS,
}
const SAME: Record<string, string> = {
  أ: 'ا', إ: 'ا', آ: 'ا', ٱ: 'ا', ء: 'ا', ئ: 'ي', ؤ: 'و', پ: 'ب', چ: 'ج', گ: 'ك', ڤ: 'ف', ک: 'ك', ی: 'ي',
}
/** A name in English letters goes by its sound, so Huda and هدى are close relatives. */
const SOUND: [RegExp, string][] = [
  [/sh/g, 'ش'], [/th/g, 'ث'], [/kh/g, 'خ'], [/gh/g, 'غ'], [/dh/g, 'ذ'], [/ch/g, 'ج'], [/ph/g, 'ف'], [/ee|ie|i|y|e/g, 'ي'],
  [/oo|ou|o|u|w/g, 'و'], [/a/g, 'ا'], [/b|p/g, 'ب'], [/[ck]/g, 'ك'], [/d/g, 'د'], [/[fv]/g, 'ف'], [/[gj]/g, 'ج'], [/h/g, 'ه'],
  [/l/g, 'ل'], [/m/g, 'م'], [/n/g, 'ن'], [/q/g, 'ق'], [/r/g, 'ر'], [/s|x/g, 'س'], [/t/g, 'ت'], [/z/g, 'ز'],
]

const MARKS = /[\u064B-\u0652\u0670\u0640\u0300-\u036F'’-]/g // vowel signs, kashida, accents, hyphens
export const letters = (name: string): string[] => {
  // Warraq has one r with a stress
  const one = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0653-\u0655]/g, '')
    .replace(MARKS, '')
    .replace(/([bcdfgjklmnpqrstvz])\1/g, '$1')
  return [...SOUND.reduce((s, [from, to]) => s.replace(from, to), one)]
    .map(c => SAME[c] ?? c)
    .map(c => (LETTERS[c] ? c : ' '))
    .join('')
    .trim()
    .replace(/ +/g, ' ')
    .split('')
}

/** Threads: 0 ground, 1 the signs, 2 the grains, 3 the edge, 4 the teeth. */
type Grid = number[][]
const WORD = ['.', 'o', 'o', '.', '.', 'o', 'o', '.', '.', 'o', 'o', '.', '.'].map(c => '.' + c + c + '.')
const column = (signs: Sign[], gap = 2): Sign =>
  Array.from({ length: 13 }, (_, r) => signs.map(s => '.'.repeat(gap / 2) + s[r] + '.'.repeat(gap / 2)).join(''))
/** Arabic begins at the right, English at the left. Hung upright, both begin at the top. */
export const nameSign = (name: string, upright = false): Sign => {
  const signs = [...letters(name).map(c => (c === ' ' ? WORD : LETTERS[c]!)), WORD]
  return column(hasArabic(name) && !upright ? signs.toReversed() : signs)
}
const middle = (sign: Sign, repeat: number): Grid => sign.map(r => [...r.repeat(repeat)].map(c => (c === '#' ? 1 : c === 'o' ? 2 : 0)))
/** One row of teeth, three threads high. They have their own count, so all are equally wide. */
const teeth = (n: number): Grid => [0, 1, 2].map(r => Array.from({ length: n * 6 }, (_, c) => (Math.abs((c % 6) - 2.5) < r + 0.6 ? 4 : 0)))

/** Rounded, because a leftover like 7e-15 is no place on a page. */
const place = (x: number, y: number): string => `${+x.toFixed(3)} ${+y.toFixed(3)}`

/** Draws a grid of threads into a box. Neighbours of one colour become one outline, so no hairlines show between threads. */
function stitch(grid: Grid, box: Box, colors: string[], turn = false): Mark[] {
  const rows = grid.length, cols = grid[0]!.length, sx = (turn ? box.h : box.w) / cols, sy = (turn ? box.w : box.h) / rows
  const at = (c: number, r: number) => (turn ? place(box.x + r * sy, box.y + c * sx) : place(box.x + c * sx, box.y + r * sy))
  const marks: Mark[] = [{ d: `M${at(0, 0)}L${at(cols, 0)}L${at(cols, rows)}L${at(0, rows)}Z`, fill: colors[0]! }]
  for (let t = 1; t < colors.length; t++) {
    const d = outline(grid, t, at)
    if (d) marks.push({ d, fill: colors[t]! })
  }
  return marks
}
/** Walks around every patch of one thread. Edges between two equal threads cancel out. */
function outline(grid: Grid, t: number, at: (c: number, r: number) => string): string {
  const next = new Map<string, [number, number][]>(), is = (r: number, c: number) => grid[r]?.[c] === t
  const edge = (a: [number, number], b: [number, number]) => {
    const ends = next.get(a.join())
    if (ends) ends.push(b)
    else next.set(a.join(), [b])
  }
  grid.forEach((row, r) => row.forEach((v, c) => {
    if (v !== t) return
    if (!is(r - 1, c)) edge([c, r], [c + 1, r])
    if (!is(r, c + 1)) edge([c + 1, r], [c + 1, r + 1])
    if (!is(r + 1, c)) edge([c + 1, r + 1], [c, r + 1])
    if (!is(r, c - 1)) edge([c, r + 1], [c, r])
  }))
  let d = ''
  for (const [start, ends] of next) while (ends.length) {
    let from = start.split(',').map(Number) as [number, number], to = ends.pop()!
    const walk = [from]
    while (to.join() !== start) {
      walk.push(to)
      const ways = next.get(to.join())!, dx = to[0] - from[0], dy = to[1] - from[1]
      // Where two patches touch at a corner, stay with this one
      const i = Math.max(0, ways.findIndex(w => (w[0] - to[0]) === -dy && (w[1] - to[1]) === dx))
      from = to
      to = ways.splice(i, 1)[0]!
    }
    const bend = walk.filter((p, i) => {
      const a = walk.at(i - 1)!, b = walk[(i + 1) % walk.length]!
      return (a[0] === p[0]) !== (p[0] === b[0])
    })
    d += 'M' + bend.map(p => at(...p)).join('L') + 'Z'
  }
  return d
}

/** The sign of one letter, in the middle of a square. */
export function letterSign(letter: string, box: Box, colours: string[]): Mark[] {
  const sign = LETTERS[letter]!, side = '.'.repeat((17 - sign[0]!.length) / 2), empty = '.'.repeat(17)
  return stitch(middle([empty, empty, ...sign.map(row => side + row + side), empty, empty], 1), box, colours)
}

export type Sides = 0 | 1 | 2 | 3
const SLIM = 0.86 // a sign may be a little narrower than its threads are high

/**
 * The band of a name, as long as the box. The name always comes out whole: it repeats a whole number of times and the threads
 * stretch a little.
 * sides: 0 only the signs, 1 with an edge, 2 with teeth, 3 with teeth and a line.
 * cap: one more word sign at the open end. A printed band is cut 3 mm shorter at both ends, and then only word signs are cut.
 */
export function weave(name: string, box: Box, colours: string[], { turn = false, sides = 2 as Sides, cap = false } = {}): Mark[] {
  const open = !cap ? '' : hasArabic(name) && !turn ? 'end' : 'start'
  return wovenSign(nameSign(name, turn), box, colours, { turn, sides, cap: open })
}
export function wovenSign(
  sign: Sign,
  box: Box,
  colours: string[],
  { turn = false, sides = 2 as Sides, cap = '' as '' | 'start' | 'end' } = {},
): Mark[] {
  const long = turn ? box.h : box.w, wide = turn ? box.w : box.h, [ground, light, , edge] = colours as [string, string, string, string]
  const side = [[0], [3, 0], [3, 3, 0, 4, 4, 4, 0], [3, 3, 3, 0, 4, 4, 4, 0, 1, 0]][sides]!
  const end = 13 + side.length * 2, thread = wide / end
  const strip = (from: number, threads: number): Box =>
    (turn
      ? { x: box.x + from * thread, y: box.y, w: threads * thread, h: long }
      : { x: box.x, y: box.y + from * thread, w: long, h: threads * thread })
  const plain = ({ x, y, w, h }: Box, fill: string): Mark => ({
    d: `M${place(x, y)}L${place(x + w, y)}L${place(x + w, y + h)}L${place(x, y + h)}Z`,
    fill,
  })
  const marks = [plain(box, ground)], thick = side.filter(t => t === 3).length, line = side.lastIndexOf(1), row = side.indexOf(4)
  if (thick) marks.push(plain(strip(0, thick), edge), plain(strip(end - thick, thick), edge))
  if (line > 0) marks.push(plain(strip(line, 1), light), plain(strip(end - line - 1, 1), light))
  if (row > 0) {
    const grid = teeth(Math.max(2, Math.round(long / (6 * thread * SLIM))))
    marks.push(
      ...stitch(grid, strip(row, 3), colours, turn).slice(1),
      ...stitch(grid.toReversed(), strip(end - row - 3, 3), colours, turn).slice(1))
  }
  const times = Math.max(1, Math.round(long / (sign[0]!.length * thread * SLIM))), word = middle(column([WORD]), 1)
  const grid = middle(sign, times).map((r, i) => (cap === 'start' ? [...word[i]!, ...r] : cap === 'end' ? [...r, ...word[i]!] : r))
  return [...marks, ...stitch(grid, strip(side.length, 13), colours, turn).slice(1)]
}
