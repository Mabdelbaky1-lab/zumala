// The greeting "Scene", and the small signs and lines of the other designs, drawn from numbers. Flat colours only: they print
// clean, stay small as files and take any company's colour.
// No flag, no emblem, no person, no official artwork. Each picture has a reason that fits in one sentence.
import { contrast, mix, type Palette } from './colour.ts'
import type { Occasion } from './occasions.ts'
import { disc, half, point, poly, put, rect, type Point } from './outline.ts'
import { shapeOf, type Box, type Mark } from './page.ts'

// ---- shapes

const MONTH = 29.53 // nights from one new moon to the next
/** The lit part of the moon on a night of the month (1 to 30), as it is seen from Riyadh: the first crescent opens to the left. */
function moon(x: number, y: number, r: number, night: number, tilt = 0): string {
  const angle = (Math.min(night, 29.4) / MONTH) * 2 * Math.PI, growing = angle < Math.PI
  const inner = Math.cos(angle) * r // more than 0 leaves a crescent, less than 0 more than half a moon
  const outer = half(x, y, r, r, growing ? 1 : -1), back = half(x, y, Math.abs(inner), r, (inner > 0) === growing ? 1 : -1, true)
  const lit = `M${point(x, y - r)}${outer}${back}Z`
  return tilt ? turned(lit, x, y, tilt) : lit
}
/** An outline, turned around a point. */
function turned(d: string, x: number, y: number, degrees: number): string {
  const angle = (degrees * Math.PI) / 180, c = Math.cos(angle), s = Math.sin(angle)
  return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, u, v) => point(x + (u - x) * c - (v - y) * s, y + (u - x) * s + (v - y) * c))
}

/** A line through all points, without a corner: each piece knows the points before and after it. */
const softLine = (points: Point[]): string => points.slice(0, -1).map((from, i) => {
  const to = points[i + 1]!, before = points[i - 1] ?? from, after = points[i + 2] ?? to
  const leaving = point(from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6)
  const arriving = point(to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6)
  return `C${leaving} ${arriving} ${point(...to)}`
}).join('')
/** Land with a soft upper edge. */
const ground = (edge: Point[], foot: number): string =>
  `M${point(...edge[0]!)}${softLine(edge)}L${point(edge.at(-1)![0], foot)}L${point(edge[0]![0], foot)}Z`

/** One stepped tooth on top of a wall of the old Najd, eight steps wide. */
const tooth = (x: number, y: number, step: number): string => {
  const left: Point[] = [[1, 0], [1, 1.3], [2, 1.3], [2, 2.6], [3, 2.6], [3, 3.9]]
  const right = left.map(([across, up]): Point => [8 - across, up]).reverse()
  return poly(...[...left, ...right].map(([across, up]): Point => [x + step * across, y - step * up]))
}
/** A small opening in such a wall, for air and light. */
const opening = (x: number, foot: number, high: number): string =>
  poly([x, foot - high], [x + high * 0.62, foot], [x - high * 0.62, foot])

// ---- what the words need to know

/** The evening sky of a palette: between the dark ground and the company colour, and always dark enough for white words. */
export function evening(p: Palette, share: number): string {
  let sky = mix(p.deep, p.brand, share)
  while (share > 0 && contrast(sky, '#ffffff') < 6) sky = mix(p.deep, p.brand, (share -= 0.04))
  return sky
}

/** The colours of the words in a picture: white in an evening sky, dark in the morning, and on a wall whatever can be read there. */
export function daylight(day: Occasion, p: Palette): Palette {
  if (day === 'national') return { ...p, onSky: p.deep, softSky: p.deep }
  return day === 'founding' ? { ...p, onSky: p.onBrand, softSky: p.onBrand } : p
}

/** How far the words move up or down so that each picture leaves them room, in shares of the width. */
export const lift = (day: Occasion, tall: boolean): number =>
  ({
    ramadan: tall ? 0.15 : 0.026,
    fitr: tall ? -0.105 : -0.122,
    adha: tall ? 0.02 : -0.004,
    national: tall ? -0.045 : -0.04,
    founding: tall ? 0.02 : 0,
  })[day]

/**
 * How far the sky moves down in a picture for a chat. It is the square one with more room above the land, and what stands in the sky
 * goes down with the words.
 */
export const drop = (w: number, h: number): number => (shapeOf({ w, h }) === 'chat' ? (h - w) * 0.44 : 0)

/**
 * The moon of Eid al-Fitr carries the words, so its size, its night and its tilt are known to both: the picture and the words.
 * In shares of the width.
 */
export const CRADLE = { r: 462 / 1080, night: 3.15, tilt: 84, y: (tall: boolean) => (tall ? 800 : 316) / 1080 }
/** How wide words may be at a height of the picture, in shares of the width. Only the moon of Eid al-Fitr leaves a narrow place. */
export function roomAt(day: Occasion, tall: boolean, y: number): number {
  if (day !== 'fitr') return 1
  const { r, night } = CRADLE, deep = Math.cos((night / MONTH) * 2 * Math.PI) * r, away = Math.abs(y - CRADLE.y(tall))
  return 2 * r * Math.sqrt(Math.max(0.1, 1 - (away / deep) ** 2)) - 0.1
}

// ---- one picture for each day. Between 0.37 and 0.65 of a square picture nothing disturbs the words

/** unit: the width has 1080 of them. floor: where the dark ground for the sender's name begins. down: see drop(). */
type View = {
  w: number; h: number; unit: number; tall: boolean; down: number; floor: number; night: string; dusk: string; glow: string
}
type Part = [fill: string, d: string]
/** What stands above the words goes down a little less than they do, so that there is more air on both sides of it. */
const HIGH = 0.6

/** Thirty nights, from the first crescent at the right to the last at the left. */
function nights({ w, h, unit, tall, down, floor }: View, p: Palette): Part[] {
  const inRow = tall ? 6 : 10, step = (tall ? 146 : 97) * unit, r = step * 0.375, top = (tall ? 270 : 122) * unit + HIGH * down
  const moons = Array.from({ length: 30 }, (_, i): Part[] => {
    const x = w / 2 + ((inRow - 1) / 2 - (i % inRow)) * step, y = top + Math.floor(i / inRow) * step * (tall ? 1 : 1.02)
    return [[evening(p, 0.5), disc(x, y, r)], [i ? p.cream : p.spark, moon(x, y, r, 2.4 + i * 0.87)]]
  })
  const hills: Point[] = [[0, 70], [0.2, 96], [0.46, 34], [0.7, 74], [1, 24]]
  return [
    [evening(p, 0.2), rect(0, 0, w, h)],
    ...moons.flat(),
    [evening(p, 0.36), ground(hills.map(([x, up]) => [w * x, floor - up * unit]), h)],
  ]
}

/** The thin moon that ends the month. In spring it lies on its back over Riyadh, and here it carries the words. */
function cradle({ w, h, unit, tall, down, floor, night, dusk }: View, p: Palette): Part[] {
  const x = w / 2, y = CRADLE.y(tall) * w + down, r = CRADLE.r * w, low = floor - (tall ? 300 : 118) * unit, band = (floor - low) / 3
  const hills: Point[] = [[0, 30], [0.22, 6], [0.5, 30], [0.8, 4], [1, 26]]
  return [
    [dusk, rect(0, 0, w, h)],
    ...[0.34, 0.62, 0.95].map((light, i): Part => [mix(dusk, p.spark, light * 0.6), rect(0, low + band * i, w, h)]),
    [mix(dusk, p.deep, 0.36), disc(x, y, r)],
    [p.cream, moon(x, y, r, CRADLE.night, CRADLE.tilt)],
    [night, ground(hills.map(([x, up]) => [w * x, floor - up * unit]), h)],
  ]
}

/** The moon of the tenth night over the tents. */
function tents({ w, h, unit, tall, down, floor, night, dusk }: View, p: Palette): Part[] {
  const x = w / 2, y = (tall ? 470 : 200) * unit + HIGH * down, r = (tall ? 170 : 112) * unit
  const rows = tall ? 6 : 4, first = floor - (tall ? 330 : 108) * unit, camp: Part[] = []
  for (let row = 0; row < rows; row++) {
    const near = row / (rows - 1), wide = (62 + (tall ? 130 : 92) * near) * unit, high = wide * 0.55
    const foot = first + (floor + 4 * unit - first) * (0.1 + 0.9 * near ** 1.2), below = foot + 60 * unit
    const lit = mix(mix(dusk, p.spark, 0.4), p.cream, 0.12 + 0.88 * near), side = mix(lit, night, 0.24)
    for (let left = w / 2 - Math.ceil(w / wide) * wide + (row % 2 ? wide / 2 : 0); left < w; left += wide) {
      const peak = left + wide * 0.42, right = left + wide, corner = left + wide * 0.6
      const door = left + wide * 0.36, frame = left + wide * 0.5
      camp.push(
        [lit, poly([left, foot], [peak, foot - high], [right, foot], [right, below], [left, below])],
        [side, poly([peak, foot - high], [right, foot], [right, below], [corner, below], [corner, foot])],
        [mix(side, night, 0.5), poly([door, below], [door, foot], [peak, foot - high * 0.46], [frame, foot], [frame, below])])
    }
  }
  return [[dusk, rect(0, 0, w, h)], [mix(dusk, p.cream, 0.2), disc(x, y, r)], [p.cream, moon(x, y, r, 10, 28)], ...camp]
}

/** The sun over a cut through the country from west to east: sea, mountains, plateau, sand. */
function country({ w, h, unit, tall, down, floor, night, glow }: View, p: Palette): Part[] {
  const high = (tall ? 420 : 236) * unit, sun = (tall ? 930 : 520) * unit + down
  const land = (...edge: Point[]): Point[] => edge.map(([x, up]) => [x * w, floor - up * high])
  const far = land(
    [0, 0], [0, 0.2], [0.08, 0.44], [0.13, 0.36], [0.2, 0.86], [0.25, 0.66], [0.29, 0.76], [0.37, 0.4], [0.5, 0.42], [1, 0.34], [1, 0])
  const plateau = land(
    [0, 0], [0.05, 0.14], [0.13, 0.55], [0.17, 0.46], [0.24, 0.62], [0.33, 0.3], [0.44, 0.34], [0.445, 0.56], [0.61, 0.56],
    [0.615, 0.46], [0.68, 0.46], [0.76, 0.28], [1, 0.24], [1, 0])
  const dunes = land(
    [0, 0.04], [0.12, 0.22], [0.2, 0.16], [0.34, 0.25], [0.5, 0.13], [0.64, 0.3], [0.74, 0.19], [0.88, 0.36], [1, 0.22])
  const near = land([0, 0.03], [0.14, 0.04], [0.3, 0.12], [0.46, 0.04], [0.6, 0.14], [0.72, 0.06], [0.86, 0.18], [1, 0.07])
  return [
    [mix(p.cream, glow, 0.12), rect(0, 0, w, h)],
    [mix(glow, p.cream, 0.42), disc(w / 2, sun, (tall ? 500 : 432) * unit)],
    [mix(glow, p.cream, 0.24), disc(w / 2, sun, (tall ? 440 : 376) * unit)],
    [mix(p.mid, p.brand, 0.2), poly(...far)],
    [mix(p.mid, p.brand, 0.62), poly(...plateau)],
    [p.brand, ground(dunes, h)],
    [mix(p.brand, night, 0.5), ground(near, h)],
  ]
}

/** The words stand on a wall of the old Najd: stepped teeth on top, and rows of small openings, some with a lamp behind. */
function wall({ w, h, unit, tall, down, floor, night, glow }: View, p: Palette): Part[] {
  const top = (tall ? 560 : 268) * unit + HIGH * down, wide = w / 9, step = wide / 8
  const far = mix(p.brand, p.spark, 0.45), shade = mix(p.brand, p.deep, 0.3)
  const tower = (left: number, right: number, up: number): Part[] => [
    [far, poly([left, top - up], [right, top - up], [right, h], [left, h])],
    ...Array.from({ length: Math.round((right - left) / (wide * 0.62)) }, (_, i): Part =>
      [far, tooth(left + i * wide * 0.62 - wide * 0.04, top - up + 1, step * 0.7)]),
  ]
  const openings = [15, 14].flatMap((count, row) => Array.from({ length: count }, (_, i): Part => [
    (i * 5 + row * 3) % 7 === 2 ? p.spark : night,
    opening(w * ((i + (row ? 1 : 0.5)) / 15), floor - (row ? 34 : 92) * unit, 40 * unit),
  ]))
  return [
    [mix(glow, p.cream, 0.58), rect(0, 0, w, h)],
    ...tower(w * 0.09, w * 0.09 + wide * 2.48, 92 * unit),
    ...(tall ? tower(w * 0.62, w * 0.62 + wide * 1.86, 180 * unit) : []),
    [p.brand, rect(0, top, w, h)],
    ...Array.from({ length: 9 }, (_, i): Part => [p.brand, tooth(i * wide, top + 1, step)]),
    [shade, rect(0, top + 30 * unit, w, 8 * unit)],
    [shade, rect(0, top + 46 * unit, w, 3 * unit)],
    ...openings,
  ]
}

const SCENES: Record<Occasion, (view: View, p: Palette) => Part[]> = {
  ramadan: nights, fitr: cradle, adha: tents, national: country, founding: wall,
}
const markOf = ([fill, d]: Part): Mark => ({ d, fill })

/** The whole picture. floor: how far below its top the dark ground for the sender's name begins. */
export function scene(day: Occasion, { x, y, w, h }: Box, floor: number, p: Palette): Mark[] {
  // The red spark of a yellow company would give a pink sky
  const glow = contrast(p.brand, '#ffffff') < 2 ? p.mid : p.spark
  const view: View = {
    w, h, floor, glow, unit: w / 1080, tall: shapeOf({ w, h }) === 'upright', down: drop(w, h), night: p.deep, dusk: evening(p, 0.5),
  }
  const parts = SCENES[day](view, p)
  if (day !== 'fitr') parts.push([p.deep, rect(0, floor, w, h - floor)]) // the hills of Eid al-Fitr are this ground already
  return parts.map(([fill, d]) => markOf([fill, x || y ? put(d, x, y) : d]))
}

// ---- for the other designs

/** One small sign of the day, for the design that is made of words. Fills a square box. */
export function daySign(day: Occasion, box: Box, main: string, second: string): Mark[] {
  const { x: left, y: top, w } = box, r = w / 2, x = left + r, y = top + r, step = w / 6
  const bar = (from: number, to: number) => rect(left, y + r * from, w, r * (to - from))
  const signs: Record<Occasion, Part[]> = {
    ramadan: [[main, moon(x, y, r, 3.4, 30)]],
    fitr: [[main, moon(x, y, r, 2.4, 38)]],
    adha: [
      [mix(second, contrast(second, '#ffffff') > 2 ? '#ffffff' : '#000000', 0.16), disc(x, y, r)],
      [main, moon(x, y, r, 10, 28)],
    ],
    national: [ // the sun above the edge of the land
      [main, turned(moon(x, y + r * 0.4, r * 0.86, 7.38), x, y + r * 0.4, -90)],
      [main, bar(0.56, 0.7)],
    ],
    founding: [ // one tooth of the wall with an opening
      [main, tooth(left - step, y + r * 0.9, step)],
      [main, bar(0.62, 1)],
      [second, opening(x, y + r * 0.62, step * 1.5)],
    ],
  }
  return signs[day].map(markOf)
}

/** Quiet lines, like wind on sand. The same words give the same lines. */
export function lines(box: Box, words: string, color: string): Mark[] {
  const gap = 3.1, width = 0.24 // mm: they stand on cards and certificates only
  let number = 7
  for (const letter of words) number = (number * 31 + letter.charCodeAt(0)) % 100003
  const chance = (i: number) => ((number * (i * 37 + 11)) % 997) / 997 // from 0 to 1, and always the same for these words
  const wave = (x: number, y: number) =>
    Math.sin(x * (2.1 + chance(1)) + y * 1.7 + chance(2) * 6) * 0.55
      + Math.sin(x * (4.3 + chance(3) * 2) - y * 2.3 + chance(4) * 6) * 0.25
      + Math.sin(x * 1.1 + chance(5) * 6 + y * 3.1) * 0.5
  const out: string[] = [], steps = 22
  for (let y = box.y - gap * 6; y < box.y + box.h + gap * 6; y += gap) {
    const upper = Array.from({ length: steps + 1 }, (_, i): Point => {
      const along = i / steps
      return [box.x + box.w * along, y + wave(along * (box.w / 60), (y - box.y) / 60) * gap * 2.6]
    })
    const lower = upper.map(([x, edge], i): Point => [x, edge + width * (0.55 + 0.45 * Math.sin(i * 0.9 + y))]).reverse()
    out.push(`M${point(...upper[0]!)}${softLine(upper)}L${point(...lower[0]!)}${softLine(lower)}Z`)
  }
  return [{ d: out.join(''), fill: color }]
}
