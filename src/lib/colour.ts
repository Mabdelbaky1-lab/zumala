// One company colour becomes a full set of colours that can be read together. It works in OKLCH, where equal steps look
// equal, and checks every pair with the contrast rule of the Web Content Accessibility Guidelines.
// The company colour itself is never changed: where it is a surface, it is exactly the colour that was typed.

export const ROLES = [
  'paper', 'cream', 'tint', 'line',                     // light grounds and thin lines on them
  'ink', 'soft',                                        // words on a light ground
  'brand', 'onBrand', 'softBrand', 'brandLine',         // the company colour, and what is written or drawn on it
  'brandText',                                          // words in the company colour on a light ground
  'deep', 'onDeep', 'softDeep', 'mid', 'edge',          // the dark ground
  'spark',                                              // the bright second colour
  'onSky', 'softSky',                                   // words in the picture of a greeting
] as const
export type Role = typeof ROLES[number]
export type Colour = Role | `#${string}`
export type Palette = Record<Role, string>

type LCH = [l: number, c: number, h: number]
type RGB = [r: number, g: number, b: number]

/** Also takes the short form and forgives a missing #. Anything else becomes a calm blue. */
export function parse(text: string): string {
  const [, short, long] = /^#?(?:([\da-f]{3})|([\da-f]{6}))$/i.exec(text.trim()) ?? []
  return '#' + (long ?? (short ? [...short].map(digit => digit + digit).join('') : '1c50a8')).toLowerCase()
}

const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const rgb = (hex: string): RGB => {
  const digits = parse(hex)
  return [1, 3, 5].map(at => channel(parseInt(digits.slice(at, at + 2), 16) / 255)) as RGB
}
const light = (hex: string): number => {
  const [r, g, b] = rgb(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** 1 is nothing, 4.5 is enough for small text, 21 is black on white. */
export const contrast = (a: string, b: string): number => {
  const [bright, dark] = [light(a), light(b)].sort((x, y) => y - x) as [number, number]
  return (bright + 0.05) / (dark + 0.05)
}

export function toLCH(hex: string): LCH {
  const [r, g, b] = rgb(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI + (B < 0 ? 360 : 0)]
}

/** Back to a hex colour. A colour that no screen can show loses strength until one can. */
export function toHex([L, C, H]: LCH): string {
  const l0 = Math.min(1, Math.max(0, L))
  for (let c = Math.max(0, C); ; c -= 0.004) {
    const a = Math.max(0, c) * Math.cos((H * Math.PI) / 180), b = Math.max(0, c) * Math.sin((H * Math.PI) / 180)
    const l = (l0 + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m = (l0 - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (l0 - 0.0894841775 * a - 1.291485548 * b) ** 3
    const out = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ]
    if (c > 0 && !out.every(v => v > -0.0005 && v < 1.0005)) continue
    return '#'
      + out
        .map(v => Math.min(1, Math.max(0, v)))
        .map(v => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0'))
        .join('')
  }
}

/** A colour between two others. */
export function mix(a: string, b: string, share: number): string {
  const [l, c, h] = toLCH(a), [L, C, H] = toLCH(b), turn = ((H - h + 540) % 360) - 180
  return toHex([l + (L - l) * share, c + (C - c) * share, c < 0.02 ? H : C < 0.02 ? h : h + turn * share])
}

/** Makes a colour darker or lighter in small steps until it can be read on every one of the given surfaces. */
function until([l, c, h]: LCH, step: number, need: number, on: string[]): string {
  let hex = toHex([l, c, h])
  while (on.some(surface => contrast(hex, surface) < need) && l > 0 && l < 1) hex = toHex([(l += step), c, h])
  return hex
}

/** Dark yellow turns olive green. Real dyers go to brown, so the hue turns towards red while it gets darker. */
const toBrown = (h: number) => (h > 60 && h < 115 ? h - (h - 48) * 0.75 : h)

/**
 * A colour picked by hand, as near to the wish as possible: a little darker or lighter, until it can be read on everything
 * behind the words.
 */
export function readable(colour: string, on: string[], need: number): string {
  const [l, c, h] = toLCH(colour), fits = (hex: string) => on.every(surface => contrast(hex, surface) >= need)
  if (fits(colour)) return colour
  for (let d = 0.01; d <= 1; d += 0.01) {
    const dark = toHex([l - d, c, toBrown(h)]), pale = toHex([l + d, c, h])
    if (l >= d && fits(dark)) return dark
    if (l + d <= 1 && fits(pale)) return pale
  }
  const least = (hex: string) => Math.min(...on.map(surface => contrast(hex, surface)))
  return least('#000000') > least('#ffffff') ? '#000000' : '#ffffff'
}

/** A line on this ground that is seen only at a second look, and that never makes the small words on it hard to read. */
function quiet(ground: string, words?: string): string {
  const [l, c, h] = toLCH(ground)
  const ways = (l > 0.42 ? [l - 0.055, l + 0.055] : [Math.max(l + 0.07, 0.21), l - 0.055]).map(L => toHex([L, c, h]))
  return ways.find(way => !words || contrast(way, words) >= 4.4) ?? ways[0]!
}
/** Quiet lines in a colour that somebody picked, painted so thinly that they are still seen only at a second look. */
export function linesOn(ground: string, wish: string): string {
  const colour = contrast(wish, ground) < 1.05 ? quiet(ground) : wish // or there would be no line at all
  let line = colour
  for (let share = 0.98; contrast(line, ground) > 1.3; share -= 0.02) line = painted(colour, ground, share)
  return line
}
/** One colour over another one that shines through. share: 1 covers it. */
const painted = (above: string, below: string, share: number): string => '#' + [1, 3, 5].map(at => {
  const [a, b] = [above, below].map(hex => parseInt(parse(hex).slice(at, at + 2), 16)) as [number, number]
  return Math.round(b + (a - b) * share).toString(16).padStart(2, '0')
}).join('')
/** A logo in one colour. It is larger than letters, so it needs less contrast than they do. */
export const logoOn = (ground: string, wish: string): string => readable(wish, [ground], 3)

/** A warm bright colour beside a company colour: gold beside most of them, red beside yellow and orange. */
export function accent(brand: string): string {
  const [, c, h] = toLCH(brand)
  return toHex(h > 25 && h < 115 && c > 0.09 ? [0.63, 0.19, 38] : [0.79, 0.125, 68])
}
const isWarm = (hex: string): boolean => {
  const [, c, h] = toLCH(hex)
  return c > 0.06 && h > 15 && h < 112
}

/** The same set for pictures of the sky: a sun, an evening and a lamp stay warm, whatever the second colour of the company is. */
export const warmed = (p: Palette): Palette => (isWarm(p.spark) ? p : { ...p, spark: accent(p.brand) })

/**
 * What a sign of the day is drawn with on a ground: the bright thread if it is warm and can be seen there, or else a light or a
 * dark tone.
 */
export const signOn = (p: Palette, ground: string, wish = p.spark): string =>
  [wish, p.cream, p.deep].find((c, i) => contrast(c, ground) >= 1.6 && (i || c !== p.spark || isWarm(c)))!

/** second: another strong colour of the company, for example from its logo. It becomes the bright thread. */
export function palette(company: string, second?: string): Palette {
  const brand = parse(company), [L, C, H] = toLCH(brand), grey = C < 0.03, yellow = H > 60 && H < 115, warm = toBrown(H)
  const paper = '#ffffff', cream = toHex([0.968, 0.018, 85]), tint = toHex([0.955, grey ? 0.004 : Math.min(0.032, C * 0.22), H])
  const deep = until([Math.min(0.3, L * 0.8), grey ? C : Math.min(C, yellow ? 0.05 : 0.08), warm], -0.01, 11, [cream])
  const ink = until([0.22, grey ? 0.01 : 0.03, warm], -0.01, 13, [paper])
  const onBrand = contrast(paper, brand) >= 4.5 ? paper
    : contrast(deep, brand) >= 4.5 ? deep
    : contrast(ink, brand) >= contrast(paper, brand) ? until([0.2, 0.02, warm], -0.01, 4.5, [brand])
    : paper
  const up = onBrand === paper // words on the company colour are lighter or darker than it
  const softBrand = until([up ? Math.max(0.86, L) : 0.42, Math.min(C, 0.05), up ? H : warm], up ? 0.01 : -0.01, 4.5, [brand])
  const mid = until([0.74, Math.min(C, yellow ? 0.13 : 0.11), H > 72 && H < 115 ? 72 : H], 0.01, 4, [deep])
  return {
    paper, cream, tint, line: toHex([0.885, grey ? 0.004 : 0.016, H]),
    ink, soft: until([0.48, grey ? 0.01 : 0.03, warm], -0.01, 5, [paper, tint, cream]),
    brand, onBrand, softBrand, brandLine: quiet(brand, softBrand),
    brandText: until([L, C, contrast(brand, paper) < 4.5 ? warm : H], -0.01, 4.5, [paper, tint, cream]),
    deep, onDeep: paper, softDeep: until([0.8, Math.min(C, 0.06), H], 0.01, 6, [deep]), mid,
    // Stripes on the dark ground: the company colour, or its lighter sister when it would vanish
    edge: contrast(brand, deep) >= 1.45 ? brand : mid,
    spark: second && toLCH(second)[1] > 0.06 ? parse(second) : accent(brand),
    onSky: paper, softSky: cream, // scene.ts says which days have a bright sky
  }
}

/** The five threads of a band: ground, signs, grains, edge, teeth. */
export const threads = (p: Palette): string[] => [p.deep, p.cream, contrast(p.spark, p.deep) >= 2.5 ? p.spark : p.mid, p.edge, p.mid]
