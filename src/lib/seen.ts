// What the eye sees on a finished page: where the letters stand, which parts touch each other, and what colour lies behind them.
import { readable } from './colour.ts'
import { isGround, stepsOf, type Box, type Item, type Mark, type Page, type TextItem } from './page.ts'

type Point = { x: number; y: number }
/** Where the letters of each line stand, without the few that climb or hang. */
export const letterBoxes = ({ lines, size }: TextItem): Box[] => lines
  .filter(line => line.text)
  .map(({ x, w, base }) => ({ x, w, y: base - 0.62 * size, h: 0.84 * size }))
const near = (a: Box, b: Box, air: number) => a.x < b.x + b.w + air && b.x < a.x + a.w + air && a.y < b.y + b.h && b.y < a.y + a.h
const covers = (a: Box, p: Point) => p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h

/**
 * Pairs of parts that touch. Side by side they need a little air, a fifth of the letter size. A drawing that covers the page
 * is a ground, and words may stand on the sign of a day.
 */
export function touching(page: Page): [string, string][] {
  const words = page.items.filter(item => item.kind === 'text').map(item => [item, letterBoxes(item)] as const)
  const found: [string, string][] = []
  const things = page.items.filter(item =>
    item.kind === 'image' || item.kind === 'code' || (item.kind === 'drawing' && item.id !== 'sign' && !isGround(page, item.box)))
  words.forEach(([a, boxes], n) => {
    for (const [b, others] of words.slice(n + 1)) {
      if (boxes.some(p => others.some(q => near(p, q, 0.2 * Math.min(a.size, b.size))))) found.push([a.id, b.id])
    }
    for (const b of things) if (boxes.some(p => near(p, b.box, 0.2 * a.size))) found.push([a.id, b.id])
  })
  return found
}

/** The colour that is seen at a point when these items lie on white paper. */
export function colourAt(items: Item[], p: Point): string {
  for (const item of items.toReversed()) {
    if (!covers(item.box, p)) continue
    if (item.kind === 'shape') return item.fill
    if (item.kind === 'drawing') for (const mark of item.marks.toReversed()) if (mark.fill && inside(mark, p)) return mark.fill
  }
  return '#ffffff'
}
const below = ({ items }: Page, item: Item): Item[] => items.slice(0, items.indexOf(item))
/** The colour behind the middle of a part. */
export const groundOf = (page: Page, item: Item): string =>
  colourAt(below(page, item), { x: item.box.x + item.box.w / 2, y: item.box.y + item.box.h / 2 })
/** The colours behind a text, looked up from the beginning to the end of each line. */
export function behind(page: Page, text: TextItem): string[] {
  const items = below(page, text)
  return [...new Set(text.lines.flatMap(line => [0.03, 0.27, 0.5, 0.73, 0.97].map(part => colourAt(items, {
    x: line.x + line.w * part,
    y: line.base - 0.25 * text.size,
  }))))]
}
/** The colour for a text, as near to the wish as it can be read there. 4.4 is what the colours of an office reach on quiet lines. */
export const legible = (page: Page, text: TextItem, wish = text.color): string => readable(wish, behind(page, text), 4.4)

/** An outline of M, L, C and Z as straight pieces, each curve in twelve. Kept, because every line of words asks for the same outlines. */
const known = new WeakMap<Mark, { box: Box; ways: number[][] }>()
function pieces(mark: Mark): { box: Box; ways: number[][] } {
  const made = known.get(mark)
  if (made) return made
  const ways: number[][] = []
  let way: number[] = []
  for (const [letter, v] of stepsOf(mark.d)) {
    if (letter === 'M') ways.push((way = v))
    else if (letter === 'L') way.push(...v)
    else if (letter === 'C') for (let n = 0; n < v.length; n += 6) {
      const x = way.at(-2)!, y = way.at(-1)!
      for (let i = 1; i <= 12; i++) {
        const t = i / 12, u = 1 - t
        const at = (from: number, k: number) =>
          u ** 3 * from + 3 * u * u * t * v[n + k]! + 3 * u * t * t * v[n + k + 2]! + t ** 3 * v[n + k + 4]!
        way.push(at(x, 0), at(y, 1))
      }
    }
  }
  let [x, y, X, Y] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const w of ways) for (let i = 0; i < w.length; i += 2) {
    x = Math.min(x, w[i]!)
    X = Math.max(X, w[i]!)
    y = Math.min(y, w[i + 1]!)
    Y = Math.max(Y, w[i + 1]!)
  }
  const now = { box: { x, y, w: X - x, h: Y - y }, ways }
  known.set(mark, now)
  return now
}
/** Counts how often the outline goes around the point, the way a canvas fills. */
function inside(mark: Mark, p: Point): boolean {
  const { box, ways } = pieces(mark)
  if (!covers(box, p)) return false
  let turns = 0
  for (const w of ways) for (let i = 0; i < w.length; i += 2) {
    const x = w[i]!, y = w[i + 1]!, X = w[(i + 2) % w.length]!, Y = w[(i + 3) % w.length]!
    if (y <= p.y !== Y <= p.y && x + ((p.y - y) / (Y - y)) * (X - x) > p.x) turns += Y > y ? 1 : -1
  }
  return turns !== 0
}
