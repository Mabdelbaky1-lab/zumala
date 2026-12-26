// A logo the way it really arrives: a JPG with a white box and a wide margin, a white sign on a coloured square, a pale one
// made for dark grounds, or a clean PNG. This takes box and margin away, finds the colours of the office, and says when it
// cannot. Pixels in, pixels out: no canvas, so it can be tested without a browser.
import { contrast, toLCH } from './colour.ts'

/** What getImageData gives. */
export type Pixels = { data: Uint8ClampedArray; width: number; height: number }

/**
 * What lay behind the sign. clear: nothing. box: a white one, gone now. tile: a coloured one, which stays, because it
 * belongs to the logo. busy: a photo or a pattern, which nobody can take away.
 */
export type Ground = 'clear' | 'box' | 'tile' | 'busy'
export type Logo = {
  ground: Ground
  own: Pixels        // for light grounds, in its own colours
  sign?: Pixels      // the bare sign, for use in one colour. Without it only `own` can be shown.
  pale: boolean      // too light for a light ground, so there it is drawn in one colour as well
  colours: string[]  // three at most: the first for grounds, the second for the bright thread
}

type RGB = [number, number, number]
const hex = (rgb: RGB): string => '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
const clamp = (v: number): number => Math.min(1, Math.max(0, v))

export function readLogo(picture: Pixels): Logo {
  const { data, width: w, height: h } = picture, rim: number[] = []
  for (let x = 0; x < w; x++) rim.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) rim.push(y * w, y * w + w - 1)
  const middle = (channel: number) => rim.map(i => data[i * 4 + channel]!).sort((a, b) => a - b)[rim.length >> 1]!
  const back: RGB = [middle(0), middle(1), middle(2)]
  const off = (i: number) =>
    Math.max(Math.abs(data[i * 4]! - back[0]), Math.abs(data[i * 4 + 1]! - back[1]), Math.abs(data[i * 4 + 2]! - back[2]))

  const solid = rim.filter(i => data[i * 4 + 3]! >= 128) // round corners leave holes in the rim of a coloured square
  if (solid.length < rim.length * 0.5) {
    const own = trim(picture)
    return { ground: 'clear', own, sign: own, ...coloursIn(own) }
  }
  if (solid.filter(i => off(i) < 26).length < solid.length * 0.85) return { ground: 'busy', own: picture, pale: false, colours: [] }

  /**
   * One flat colour lies behind it. A JPG is dirty around every edge, so a little difference still counts as ground, and what
   * is half ground gets its own colour back.
   */
  const cut = (from: number, to: number): Pixels => {
    const out = new Uint8ClampedArray(data.length)
    for (let i = 0; i < w * h; i++) {
      const alpha = clamp((off(i) - from) / (to - from)) * (data[i * 4 + 3]! / 255)
      if (!alpha) continue
      for (let c = 0; c < 3; c++) out[i * 4 + c] = alpha < 1 ? (data[i * 4 + c]! - (1 - alpha) * back[c]!) / alpha : data[i * 4 + c]!
      out[i * 4 + 3] = alpha * 255
    }
    return trim({ data: out, width: w, height: h })
  }
  const [light, strength] = toLCH(hex(back)), sign = cut(28, 84), seen = coloursIn(sign)
  if (light >= 0.9 && strength <= 0.05) return { ground: 'box', own: cut(14, 64), sign, colours: seen.colours, pale: false }
  const colours = strength > 0.04 || !seen.colours[0] ? [hex(back), ...seen.colours].slice(0, 3) : seen.colours
  return { ground: 'tile', own: picture, sign, pale: false, colours }
}

/** Without the empty margin. Specks do not count: a row or a column belongs to the logo when at least two of its pixels are solid. */
function trim(picture: Pixels): Pixels {
  const { data, width, height } = picture, rows = new Uint32Array(height), columns = new Uint32Array(width)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3]! > 100) { rows[y]!++; columns[x]!++ }
  }
  const first = (counts: Uint32Array) => counts.findIndex(n => n > 1), last = (counts: Uint32Array) => counts.findLastIndex(n => n > 1)
  const x = first(columns), y = first(rows)
  if (x < 0 || y < 0) return picture
  const w = last(columns) - x + 1, h = last(rows) - y + 1, out = new Uint8ClampedArray(w * h * 4)
  for (let row = 0; row < h; row++) {
    const from = ((y + row) * width + x) * 4
    out.set(data.subarray(from, from + w * 4), row * w * 4)
  }
  return { data: out, width: w, height: h }
}

/**
 * The colours that a person would name, three at most. A strong colour counts more than grey or black, white does not count.
 * First comes one that can carry white words, if it fills a good part of the logo: it makes the better ground.
 */
function coloursIn({ data }: Pixels): { colours: string[]; pale: boolean } {
  const bins = new Map<number, [count: number, r: number, g: number, b: number]>()
  let all = 0, light = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! <= 230) continue
    const key = (data[i]! >> 4 << 8) | (data[i + 1]! >> 4 << 4) | (data[i + 2]! >> 4), bin = bins.get(key) ?? [0, 0, 0, 0]
    bin[0]++
    bin[1] += data[i]!
    bin[2] += data[i + 1]!
    bin[3] += data[i + 2]!
    bins.set(key, bin)
    all++
  }
  // A JPG has many shades of one colour: near ones count together
  const groups: { count: number; hex: string; strength: number; light: number; at: RGB }[] = []
  for (const [count, r, g, b] of [...bins.values()].sort((a, b) => b[0] - a[0]).slice(0, 400)) {
    const colour = hex([r / count, g / count, b / count]), [l, strength, hue] = toLCH(colour), angle = hue * Math.PI / 180
    const at: RGB = [l, strength * Math.cos(angle), strength * Math.sin(angle)]
    if (contrast(colour, '#ffffff') < 1.6) light += count
    const near = groups.find(group => Math.hypot(group.at[0] - at[0], group.at[1] - at[1], group.at[2] - at[2]) < 0.09)
    if (near) near.count += count
    else groups.push({ count, hex: colour, strength, light: l, at })
  }
  const best = groups
    .map(({ count, hex, strength, light }) => ({
      hex,
      weight: count < all * 0.03 || (light > 0.94 && strength < 0.05) ? 0 : count * (0.06 + Math.min(strength, 0.2)),
    }))
    .filter(({ weight }) => weight).sort((a, b) => b.weight - a.weight).slice(0, 3)
  const ground = best.find(({ hex, weight }) => contrast(hex, '#ffffff') >= 4.5 && weight > best[0]!.weight * 0.35) ?? best[0]
  return {
    colours: ground ? [ground, ...best.filter(other => other !== ground)].map(({ hex }) => hex) : [],
    pale: all > 0 && light > all * 0.7,
  }
}

/**
 * The sign in one colour. Its strongest tone is full and lighter ones are thinner, so two parts of a logo that touch can still
 * be told apart.
 */
export function oneColour({ ground, own, sign }: Pick<Logo, 'ground' | 'own' | 'sign'>, ink: string): Pixels {
  if (!sign) return own
  const { data, width, height } = sign, [r, g, b] = [1, 3, 5].map(i => parseInt(ink.slice(i, i + 2), 16)) as RGB
  const tone = (i: number) =>
    Math.cbrt(0.2126 * (data[i]! / 255) ** 2.2 + 0.7152 * (data[i + 1]! / 255) ** 2.2 + 0.0722 * (data[i + 2]! / 255) ** 2.2)
  const seen: number[] = []
  for (let i = 0; i < data.length; i += 4 * 7) if (data[i + 3]! > 230) seen.push(tone(i))
  seen.sort((a, b) => a - b)
  const low = seen[Math.floor(seen.length * 0.04)] ?? 0, high = seen[Math.floor(seen.length * 0.96)] ?? 0, spread = high - low
  const forDark = ground === 'tile' || low > 0.8 // a sign made for a dark ground is strongest where it is light
  const out = new Uint8ClampedArray(data.length)
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue
    const thin = spread < 0.12 ? 0 : clamp((forDark ? high - tone(i) : tone(i) - low) / spread)
    out[i] = r
    out[i + 1] = g
    out[i + 2] = b
    out[i + 3] = data[i + 3]! * (1 - 0.5 * thin)
  }
  return { data: out, width, height }
}
