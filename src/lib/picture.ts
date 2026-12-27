// The greeting "Drawing": one warm drawing for each day. Brass, dough, wool and clay keep their own colours, everything else
// takes the colours of the company. No flag, no emblem, no person, no official artwork, no building that can be recognised.
import { mix, type Palette } from './colour.ts'
import type { Shape } from './design.ts'
import type { Occasion } from './occasions.ts'
import { curve, disc, mirror, poly, put, rect, ring, star, stroke, type Point } from './outline.ts'
import { shapeOf, type Box, type Mark } from './page.ts'
import { evening } from './scene.ts'

/** Where the words begin, in shares of the width: each drawing leaves its own free place. */
export const SPOT: Record<Occasion, Record<Shape, number>> = {
  ramadan: { square: 566 / 1080, chat: 800 / 1080, upright: 960 / 1080 },
  fitr: { square: 306 / 1080, chat: 433 / 1080, upright: 619 / 1080 },
  adha: { square: 92 / 1080, chat: 190 / 1080, upright: 440 / 1080 },
  national: { square: 70 / 1080, chat: 118 / 1080, upright: 330 / 1080 },
  founding: { square: 58 / 1080, chat: 100 / 1080, upright: 262 / 1080 },
}
/**
 * The colours of the words there: white in the evening, dark on the paper of the sweets and in front of the house, and on the
 * company colour whatever can be read on it.
 */
export const tone = (day: Occasion, p: Palette): Palette => {
  if (day === 'ramadan') return { ...p, onSky: p.paper, softSky: p.cream }
  return day === 'fitr' || day === 'founding' ? { ...p, onSky: p.deep, softSky: p.soft } : { ...p, onSky: p.onBrand, softSky: p.softBrand }
}

const DOUGH = '#f2d3a0', CRUST = '#ddb077', BAKED = '#c98f4e'                  // date biscuits
const BRASS = '#e3b04b', GLEAM = '#f4d58d', BRONZE = '#b57b27'                 // the coffee pot
const WALL = '#d9a877', SHADE = '#c58f5c', LIME = '#eac79b', WOOD = '#7c4a28' // the house of clay, and every handle
const ROSE = '#c58a7c'                                                         // the ears of the sheep

/** Every sheet is 1080 units wide. floor: how far below its top the dark ground for the sender's name begins. */
type Sheet = { h: number; floor: number; shape: Shape }
type Part = [fill: string, d: string]
const at = (x: number, y: number, size: number, parts: Part[], degrees = 0): Part[] => parts.map(([fill, d]) => [
  fill,
  put(d, x, y, size, degrees),
])
const sheet = ({ h }: Sheet, fill: string): Part => [fill, rect(0, 0, 1080, h)]
const inBrand = (p: Palette): string => mix(p.brand, p.deep, 0.55) // a shadow on the company colour

/** One lantern, and the light around it. */
function lantern(on: Sheet, p: Palette): Part[] {
  const { h, shape } = on, lamp = p.spark, night = p.deep
  const y = { square: 322, chat: 430, upright: 595 }[shape], size = shape === 'square' ? 0.84 : 1
  const halo = [900, 720, 560, 410].map((r, i): Part => [evening(p, 0.15 * (i + 1)), disc(540, y, r * size)])
  const stars = ([
    [110, 150], [230, 420], [92, 690], [964, 210], [880, 520], [1000, 760], [330, 120], [770, 110],
  ] as const).map(([x, y], i): Part =>
    [lamp, poly(...star(x, (y * h) / 1688, i % 3 ? 8 : 13, 0.4))])

  const chain: Part[] = [
    [lamp, rect(-2.5, -y / size, 5, y / size - 262)],
    [lamp, ring(0, -246, 17, 8)],
    [lamp, poly([-14, -226], [14, -226], [20, -206], [-20, -206])],
  ]
  const right = curve([0, -206], [52, -198], [86, -164], [92, -118])
  const dome = [...right, ...mirror(right).reverse()]
  const rib = curve([-46, -118], [-44, -156], [-26, -188], [0, -204])
  const roof: Part[] = [
    [night, poly(...dome)],
    [lamp, stroke(dome, 7, true)],
    [lamp, stroke(rib, 5)],
    [lamp, stroke(mirror(rib), 5)],
    [lamp, rect(-2.5, -204, 5, 86)],
    [lamp, rect(-104, -120, 208, 20)],
  ]

  const outer: Point[] = [[-88, -100], [-122, 40], [-88, 180]], inner: Point[] = [[-30, -100], [-42, 40], [-30, 180]]
  const glass: Part[] = [
    [p.cream, poly([-88, -100], [88, -100], [122, 40], [88, 180], [-88, 180], [-122, 40])],
    ...[outer, mirror(outer), inner, mirror(inner)].map((bar): Part => [night, stroke(bar, 8)]),
    [night, rect(-122, 37, 244, 6)],
  ]
  const atSide: Point[][] = [[[-76, -60], [-60, -20], [-80, 0], [-98, -26]], [[-80, 80], [-60, 100], [-72, 142], [-94, 110]]]
  const inMiddle: Point[][] = [[[-16, -84], [0, -40], [16, -84]], [[-16, 164], [0, 120], [16, 164]]]
  const panes = [...atSide, ...inMiddle, ...atSide.map(mirror)].flatMap((pane): Part[] => [
    [lamp, poly(...pane)],
    [night, stroke(pane, 5, true)],
  ])
  const flower: Part[] = [
    [lamp, poly(...star(0, 40, 62))],
    [night, stroke(star(0, 40, 62), 7, true)],
    [p.cream, poly(...star(0, 40, 26))],
    [night, stroke(star(0, 40, 26), 6, true)],
  ]
  const foot: Point[] = [[-80, 200], [80, 200], [60, 236], [-60, 236]]

  return [
    sheet(on, evening(p, 0.05)),
    ...halo,
    [mix(p.brand, p.mid, 0.62), disc(540, y, 272 * size)],
    ...at(540, y, size, [
      ...chain,
      ...roof,
      ...glass,
      ...panes,
      ...flower,
      [lamp, rect(-104, 180, 208, 20)],
      [night, poly(...foot)],
      [lamp, stroke(foot, 7, true)],
    ]),
    ...stars,
  ]
}

/** A tray of date biscuits and wrapped sweets, and a sash for the words. */
function sweets(on: Sheet, p: Palette): Part[] {
  const across = 216, down = 205, rows = Math.ceil(on.floor / down) + 1, first = (on.floor - (rows - 1) * down) / 2
  const petal = 'M44 -8C56.15 -8 66 -4.42 66 0C66 4.42 56.15 8 44 8C31.85 8 22 4.42 22 0C22 -4.42 31.85 -8 44 -8Z'
  const stamps: Part[][] = [ // what is pressed into the dough: a star, a flower, or rings
    [[BAKED, stroke(star(0, 0, 60), 7, true)], [BAKED, poly(...star(0, 0, 30))]],
    [...Array.from({ length: 12 }, (_, i): Part => [BAKED, put(petal, 0, 0, 1, i * 30)]), [BAKED, disc(0, 0, 12)]],
    [58, 38, 18].map((r): Part => [BAKED, ring(0, 0, r, 6)]),
  ]
  const biscuit = (stamp: Part[]): Part[] => [
    [mix(p.brand, p.deep, 0.4), disc(5, 9, 92)],
    [CRUST, disc(0, 0, 92)],
    [DOUGH, disc(0, 0, 83)],
    ...stamp,
  ]

  const papers = [[p.spark, mix(p.spark, BAKED, 0.5)], [p.tint, mix(p.tint, p.brand, 0.34)]] as const
  const wing: Point[] = [[34, 0], [78, -30], [70, 0], [78, 30]]
  const sweet = ([light, dark]: readonly [string, string]): Part[] => [
    [dark, poly(...wing)],
    [dark, poly(...mirror(wing))],
    [light, 'M-18 -30L18 -30C32 -30 42 -18 42 0C42 18 32 30 18 30L-18 30C-32 30 -42 18 -42 0C-42 -18 -32 -30 -18 -30Z'],
    [dark, stroke([[-14, -30], [-2, 30]], 8)],
    [dark, stroke([[10, -30], [22, 30]], 8)],
  ]

  const tray = Array.from({ length: rows * 7 }, (_, i): Part[] => {
    const row = Math.floor(i / 7), column = (i % 7) - 1, x = (column + (row % 2 ? 1 : 0.5)) * across, y = first + row * down
    if ((row + column * 2 + 40) % 4 !== 1) return at(x, y, 1, biscuit(stamps[(row * 2 + column + 9) % 3]!))
    return at(x, y, 1.06, sweet(papers[(i + 1) % 2]!), [24, -32, 60, -8][(i + 1) % 4]!)
  }).flat()

  const middle = on.floor / 2, stripe = (y: number, h: number, fill: string): Part => [fill, rect(0, middle + y, 1080, h)]
  return [
    sheet(on, p.brand),
    ...tray,
    stripe(-179, 358, inBrand(p)),
    stripe(-165, 330, p.paper),
    stripe(-153, 5, p.brand),
    stripe(148, 5, p.brand),
  ]
}

/** One sheep. Its wool is the picture. */
function sheep(on: Sheet, p: Palette): Part[] {
  const { floor, shape } = on, top = floor - { square: 420, chat: 520, upright: 620 }[shape]
  const rows = Math.ceil((floor - top) / 74) + 1, line = mix(p.deep, p.paper, 0.55)
  const curl = (x: number, y: number, r: number): Part[] => [[p.line, disc(x, y, r + 3.5)], [p.paper, disc(x, y, r - 3.5)]]
  const wool = Array.from({ length: rows }, (_, row): Part[] => {
    const wide = 200 + 330 * Math.sin((Math.min(1, (row / (rows - 1)) * 1.25) * Math.PI) / 2)
    const curls = Math.max(3, Math.round((wide * 2) / 128))
    return Array.from({ length: curls + 1 }, (_, i) => curl(540 - wide + (i * wide * 2) / curls, top + 40 + row * 74, 78)).flat()
  }).flat()

  const other = (d: string): string => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${-x} ${y}`)
  const ear = 'M-96 -70C-150 -96 -206 -84 -226 -44C-190 -14 -132 -18 -92 -34Z'
  const inside = 'M-110 -62C-146 -76 -184 -70 -200 -46C-174 -30 -134 -30 -106 -42Z'
  const head = 'M0 -120C76 -120 112 -72 106 -8C102 62 62 138 0 138C-62 138 -102 62 -106 -8C-112 -72 -76 -120 0 -120Z'
  const eyes: Part[] = [[p.paper, disc(-46, -14, 17)], [p.paper, disc(46, -14, 17)], [p.ink, disc(-43, -12, 9)], [p.ink, disc(43, -12, 9)]]
  const muzzle: Part[] = [
    [line, stroke(curve([-20, 74], [-12, 86], [12, 86], [20, 74], 8), 6)],
    [line, rect(-3, 82, 6, 16)],
    [line, stroke(curve([-24, 104], [-10, 116], [10, 116], [24, 104], 8), 6)],
  ]
  const face: Part[] = [
    [p.deep, ear],
    [p.deep, other(ear)],
    [ROSE, inside],
    [ROSE, other(inside)],
    [p.deep, head],
    ...curl(-62, -108, 42),
    ...curl(62, -108, 42),
    ...curl(0, -126, 52),
    ...eyes,
    ...muzzle,
  ]
  return [
    sheet(on, p.brand),
    [p.brandLine, disc(540, floor + 40, shape === 'upright' ? 860 : 700)],
    ...wool,
    ...at(540, top + (shape === 'square' ? 196 : 250), 1, face),
  ]
}

/** A house of clay: a stepped line of the roof, small openings for the air, a painted door. */
function house(on: Sheet, p: Palette): Part[] {
  const { floor, shape } = on, top = floor - { square: 400, chat: 560, upright: 760 }[shape]
  const tower = top - { square: 74, chat: 100, upright: 118 }[shape]
  const tooth = (x: number, y: number, w: number): string =>
    poly(...([
      [0, 0], [0, 0.34], [0.17, 0.34], [0.17, 0.68], [0.34, 0.68], [0.34, 1], [0.66, 1], [0.66, 0.68], [0.83, 0.68],
      [0.83, 0.34], [1, 0.34], [1, 0],
    ] as const).map(([along, up]): Point => [x + along * w, y - up * w]))
  const opening = (x: number, y: number, size: number): string => poly(
    [x, y],
    [x + size / 2, y + size * 0.95],
    [x - size / 2, y + size * 0.95])
  const walls: Part[] = [
    [SHADE, rect(720, tower, 300, floor - tower)], ...[0, 1, 2].map((i): Part => [SHADE, tooth(728 + i * 100, tower + 1, 84)]),
    [WALL, rect(0, top, 1080, floor - top)], ...Array.from({ length: 9 }, (_, i): Part => [WALL, tooth(14 + i * 120, top + 1, 92)]),
    [LIME, rect(0, top + 29, 1080, 10)],
    ...Array.from({ length: 18 }, (_, i): Part => [i % 2 ? WOOD : SHADE, opening(30 + i * 60, top + 58, 40)]),
  ]
  const airFrom = top + { square: 150, chat: 190, upright: 250 }[shape]
  const air = [170, 910].flatMap(x => [3, 2, 1].flatMap((inRow, row) => Array.from(
    { length: inRow },
    (_, i): Part => [WOOD, opening(x + (i - (inRow - 1) / 2) * 76, airFrom + row * 66, 48)])))

  const left = 408
  const wide = 264
  const high = floor - top - { square: 124, chat: 170, upright: 250 }[shape]
  const panels = shape === 'upright' ? 6 : 4
  const step = high / panels
  const size = Math.min(26, step / 2 - 16)
  const panel = (i: number): Part[] => {
    const y = floor - high + i * step, middle = y + step / 2
    const signs = [466, 540, 614].flatMap((x, k): Part[] => {
      const diamond: Point[] = [[x, middle - size], [x + size, middle], [x, middle + size], [x - size, middle]]
      return i % 2
        ? [[LIME, ring(x, middle, size - 4, 5)], [p.mid, disc(x, middle, size / 3)]]
        : [...(k === 1 ? [[p.mid, poly(...diamond)] as Part] : []), [LIME, stroke(diamond, 5, true)]]
    })
    return [
      [LIME, stroke([[left + 14, y + 9], [left + wide - 14, y + 9], [left + wide - 14, y + step - 9], [left + 14, y + step - 9]], 5, true)],
      ...signs,
    ]
  }
  const door: Part[] = [
    [LIME, rect(left - 22, floor - high - 22, wide + 44, high + 22)],
    [WOOD, rect(left, floor - high, wide, high)],
    ...Array.from({ length: panels }, (_, i) => panel(i)).flat(),
  ]
  return [sheet(on, p.tint), [mix('#ffe3b0', '#ffffff', 0.35), disc(540, top - 10, shape === 'square' ? 330 : 430)], ...walls, ...air, ...door]
}

/** The coffee pot that every office fills for its guests, and the cups. */
function coffee(on: Sheet, p: Palette): Part[] {
  const { floor, shape } = on
  const size = { square: 1, chat: 1.25, upright: 1.42 }[shape]
  const foot = floor - { square: 30, chat: 42, upright: 60 }[shape]
  const light = { square: { up: 250, r: 372 }, chat: { up: 320, r: 420 }, upright: { up: 380, r: 470 } }[shape]
  const tooth = (x: number, y: number, w: number): string => poly([x, y - w * 0.95], [x + w / 2, y], [x - w / 2, y])
  const spout = [
    ...curve([-40, -104], [-92, -126], [-150, -150], [-214, -96]),
    ...curve([-214, -96], [-160, -112], [-108, -84], [-56, -10]),
  ]
  const pot: Part[] = [
    [WOOD, stroke(curve([50, -104], [168, -150], [196, -20], [96, 62], 20), 24)], [BRONZE, poly(...spout)],
    [BRASS, 'M-46 -74C-50 -20 -124 20 -124 100C-124 146 -104 172 -86 190L86 190C104 172 124 146 124 100C124 20 50 -20 46 -74Z'],
    [GLEAM, 'M-46 -74C-50 -20 -124 20 -124 100C-124 146 -104 172 -86 190L-34 190C-56 160 -66 132 -62 96C-56 38 -14 -10 -14 -74Z'],
    [BRONZE, rect(-52, -84, 104, 14)], [BRASS, poly([-58, -118], [58, -118], [48, -84], [-48, -84])], [BRONZE, rect(-66, -128, 132, 12)],
    [BRASS, 'M-60 -128C-54 -176 -22 -190 -8 -214L8 -214C22 -190 54 -176 60 -128Z'],
    [GLEAM, 'M-60 -128C-54 -176 -22 -190 -8 -214L0 -214C-8 -186 -26 -170 -28 -128Z'],
    [BRONZE, disc(0, -226, 14)],
    [BRONZE, rect(-92, 184, 184, 14)],
    ...Array.from({ length: 9 }, (_, i): Part => [WOOD, tooth(-96 + i * 24, 92, 20)]),
    [WOOD, rect(-112, 116, 224, 6)],
    ...Array.from({ length: 8 }, (_, i): Part => [WOOD, disc(-84 + i * 24, 138, 5)]),
  ]
  const cup: Part[] = [
    [p.paper, 'M-46 -76C-44 -30 -30 -8 -22 0L22 0C30 -8 44 -30 46 -76Z'], [p.line, 'M6 -76C8 -34 4 -10 0 0L22 0C30 -8 44 -30 46 -76Z'],
    ...Array.from({ length: 5 }, (_, i): Part => [i % 2 ? p.spark : p.brandText, tooth(-30 + i * 15, -44, 15)]),
    [p.brandText, rect(-41, -40, 82, 4)],
    [p.brandText, rect(-45, -70, 90, 4)],
  ]
  const cups = ([
    [-330, 0.9], [-228, 1.04], [250, 1.04], [350, 0.9],
  ] as const).flatMap(([x, k]) => at(540 + x * size * (shape === 'square' ? 1 : 0.92), foot - 2, size * k, cup))
  const tray = 'M-430 0C-430 -14 -240 -24 0 -24C240 -24 430 -14 430 0C430 14 240 24 0 24C-240 24 -430 14 -430 0Z'
  return [
    sheet(on, p.brand),
    [p.brandLine, disc(540, floor - light.up, light.r)],
    ...at(540, foot + 2, size, [[inBrand(p), tray]]),
    ...at(540, foot - 190 * size, size, pot),
    ...cups,
  ]
}

const DRAWINGS: Record<Occasion, (on: Sheet, p: Palette) => Part[]> = {
  ramadan: lantern, fitr: sweets, adha: sheep, founding: house, national: coffee,
}

/** The whole picture. floor: how far below its top the dark ground for the sender's name begins; nothing important stands below it. */
export function picture(day: Occasion, box: Box, floor: number, colours: Palette): Mark[] {
  const unit = box.w / 1080, on: Sheet = { h: box.h / unit, floor: floor / unit, shape: shapeOf(box) }
  return [...DRAWINGS[day](on, colours), [colours.deep, rect(0, on.floor, 1080, on.h - on.floor)] as Part].map(([fill, d]) =>
    ({ fill, d: put(d, box.x, box.y, unit) }))
}
