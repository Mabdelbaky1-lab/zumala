// The pictures of the greeting cards, drawn from numbers. Flat colours only: they print clean, stay small as files and take any company's colour.
// No flag, no emblem, no person, no official artwork. Each picture has a reason that fits in one sentence.
import { contrast, mix, type Palette } from './colour.ts'
import type { Occasion } from './occasions.ts'
import type { Box, Mark } from './page.ts'

type P = [x: number, y: number]
const n = (v: number) => +v.toFixed(2)
const poly = (...ps: P[]) => 'M' + ps.map(p => `${n(p[0])} ${n(p[1])}`).join('L') + 'Z'
const K = 0.5522847
/** Half an ellipse from top to bottom; side 1 bends to the right, -1 to the left. */
const half = (x: number, y: number, rx: number, ry: number, side: number, up = false) => {
  const d = up ? -1 : 1, s = rx * side
  return `C${n(x + s * K)} ${n(y - ry * d)} ${n(x + s)} ${n(y - ry * K * d)} ${n(x + s)} ${n(y)}C${n(x + s)} ${n(y + ry * K * d)} ${n(x + s * K)} ${n(y + ry * d)} ${n(x)} ${n(y + ry * d)}`
}
export const disc = (x: number, y: number, r: number) => `M${n(x)} ${n(y - r)}${half(x, y, r, r, 1)}${half(x, y, r, r, -1, true)}Z`
/** The lit part of the moon on a night of the month (1 to 30), as it is seen from Riyadh: the first crescent opens to the left. */
export function moon(x: number, y: number, r: number, night: number, tilt = 0): string {
  const angle = (Math.min(night, 29.4) / 29.53) * 2 * Math.PI, growing = angle < Math.PI, inner = Math.cos(angle) * r // > 0: crescent, < 0: more than half
  const d = `M${n(x)} ${n(y - r)}${half(x, y, r, r, growing ? 1 : -1)}${half(x, y, Math.abs(inner), r, (inner > 0 ? 1 : -1) * (growing ? 1 : -1), true)}Z`
  return tilt ? spin(d, x, y, tilt) : d
}
const spin = (d: string, x: number, y: number, deg: number) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, u, v) => `${n(x + (u - x) * c - (v - y) * s)} ${n(y + (u - x) * s + (v - y) * c)}`) }
/** A soft line through points, closed along the lower edge. */
function ground(ps: P[], floor: number): string {
  let d = `M${n(ps[0]![0])} ${n(ps[0]![1])}`
  for (let i = 0; i < ps.length - 1; i++) { const a = ps[i - 1] ?? ps[i]!, b = ps[i]!, c = ps[i + 1]!, e = ps[i + 2] ?? c
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}` }
  return d + `L${n(ps.at(-1)![0])} ${n(floor)}L${n(ps[0]![0])} ${n(floor)}Z`
}
/** The evening sky of a palette: between the dark ground and the company colour, and always dark enough for white words. */
const evening = (p: Palette, t: number) => { let k = t, c = mix(p.deep, p.brand, k); while (k > 0 && contrast(c, '#ffffff') < 6) c = mix(p.deep, p.brand, (k -= 0.04)); return c }
/** The colours of the words in a picture: white in an evening sky, dark in the morning, and on a wall whatever can be read there. */
export const daylight = (o: Occasion, p: Palette): Palette =>
  o === 'national' ? { ...p, onSky: p.deep, softSky: p.deep } : o === 'founding' ? { ...p, onSky: p.onBrand, softSky: p.onBrand } : p

/** How far the words move up or down so that each picture leaves them room, in shares of the width. */
export const lift = (o: Occasion, tall: boolean): number => ({ ramadan: tall ? 0.15 : 0.026, fitr: tall ? -0.105 : -0.122, adha: tall ? 0.02 : -0.004, national: tall ? -0.045 : -0.04, founding: tall ? 0.02 : 0 })[o]

/** The moon of Eid al-Fitr carries the words, so its size, its night and its tilt are known to both: the picture and the words. In shares of the width. */
export const CRADLE = { r: 462 / 1080, night: 3.15, tilt: 84, y: (tall: boolean) => (tall ? 800 : 316) / 1080 }
/** How wide words may be at a height of the picture, in shares of the width. Only the moon of Eid al-Fitr leaves a narrow place. */
export function roomAt(o: Occasion, tall: boolean, y: number): number {
  if (o !== 'fitr') return 1
  const { r, night } = CRADLE, deep = Math.cos((night / 29.53) * 2 * Math.PI) * r, dy = Math.abs(y - CRADLE.y(tall))
  return 2 * r * Math.sqrt(Math.max(0.1, 1 - (dy / deep) ** 2)) - 0.1
}

/** The whole picture. floor: where the dark ground for the sender's name begins. Between 0.37 and 0.65 of a square picture nothing disturbs the words. */
export function scene(o: Occasion, b: Box, floor: number, p: Palette): Mark[] {
  const W = b.w, H = b.h, tall = H > W * 1.3, u = W / 1080, m: Mark[] = [], add = (fill: string, d: string) => m.push({ d, fill })
  const rect = (y: number, h: number) => poly([0, y], [W, y], [W, y + h], [0, y + h])
  const night = p.deep, dusk = evening(p, 0.5), glow = contrast(p.brand, '#ffffff') < 2 ? p.mid : p.spark // the red spark of a yellow company would give a pink sky
  if (o === 'ramadan') { // thirty nights, from the first crescent at the right to the last at the left
    add(evening(p, 0.2), rect(0, H))
    const cols = tall ? 6 : 10, step = tall ? 146 * u : 97 * u, r = step * 0.375, top = tall ? 270 * u : 122 * u
    for (let i = 1; i <= 30; i++) { const c = (i - 1) % cols, row = Math.floor((i - 1) / cols), x = W / 2 + ((cols - 1) / 2 - c) * step, y = top + row * step * (tall ? 1 : 1.02)
      add(evening(p, 0.5), disc(x, y, r)); add(i === 1 ? p.spark : p.cream, moon(x, y, r, 2.4 + (i - 1) * 0.87)) }
    add(evening(p, 0.36), ground([[0, floor - 70 * u], [W * 0.2, floor - 96 * u], [W * 0.46, floor - 34 * u], [W * 0.7, floor - 74 * u], [W, floor - 24 * u]], H))
    add(night, rect(floor, H - floor))
  }
  if (o === 'fitr') { // the thin moon that ends the month. In spring it lies on its back over Riyadh, and here it carries the words
    add(dusk, rect(0, H))
    const x = W / 2, r = CRADLE.r * W, y = CRADLE.y(tall) * W, low = floor - (tall ? 300 : 118) * u, band = (floor - low) / 3
    ;[0.34, 0.62, 0.95].forEach((t, i) => add(mix(dusk, p.spark, t * 0.6), rect(low + band * i, H)))
    add(mix(dusk, p.deep, 0.36), disc(x, y, r)); add(p.cream, moon(x, y, r, CRADLE.night, CRADLE.tilt))
    add(night, ground([[0, floor - 30 * u], [W * 0.22, floor - 6 * u], [W * 0.5, floor - 30 * u], [W * 0.8, floor - 4 * u], [W, floor - 26 * u]], H))
  }
  if (o === 'adha') { // the moon of the tenth night over the tents
    add(dusk, rect(0, H))
    const r = (tall ? 170 : 112) * u, x = W / 2, y = (tall ? 470 : 200) * u
    add(mix(dusk, p.cream, 0.2), disc(x, y, r)); add(p.cream, moon(x, y, r, 10, 28))
    const rows = tall ? 6 : 4, from = floor - (tall ? 330 : 108) * u
    for (let i = 0; i < rows; i++) {
      const t = i / (rows - 1), w = (62 + (tall ? 130 : 92) * t) * u, h = w * 0.55, foot = from + (floor + 4 * u - from) * (0.1 + 0.9 * t ** 1.2), lit = mix(mix(dusk, p.spark, 0.4), p.cream, 0.12 + 0.88 * t), side = mix(lit, night, 0.24), from0 = W / 2 - Math.ceil(W / w) * w + (i % 2 ? w / 2 : 0)
      for (let X = from0; X < W; X += w) { const peak = X + w * 0.42
        add(lit, poly([X, foot], [peak, foot - h], [X + w, foot], [X + w, foot + 60 * u], [X, foot + 60 * u])); add(side, poly([peak, foot - h], [X + w, foot], [X + w, foot + 60 * u], [X + w * 0.6, foot + 60 * u], [X + w * 0.6, foot]))
        add(mix(side, night, 0.5), poly([X + w * 0.36, foot + 60 * u], [X + w * 0.36, foot], [X + w * 0.42, foot - h * 0.46], [X + w * 0.5, foot], [X + w * 0.5, foot + 60 * u])) }
    }
    add(night, rect(floor, H - floor))
  }
  if (o === 'national') { // the sun over a cut through the country from west to east: sea, mountains, plateau, sand
    add(mix(p.cream, glow, 0.12), rect(0, H))
    const h = (tall ? 420 : 236) * u, at = (x: number, y: number): P => [x * W, floor - y * h], y = tall ? 930 * u : 520 * u
    add(mix(glow, p.cream, 0.42), disc(W / 2, y, (tall ? 500 : 432) * u)); add(mix(glow, p.cream, 0.24), disc(W / 2, y, (tall ? 440 : 376) * u))
    add(mix(p.mid, p.brand, 0.2), poly(at(0, 0), at(0, 0.2), at(0.08, 0.44), at(0.13, 0.36), at(0.2, 0.86), at(0.25, 0.66), at(0.29, 0.76), at(0.37, 0.4), at(0.5, 0.42), at(1, 0.34), at(1, 0)))
    add(mix(p.mid, p.brand, 0.62), poly(at(0, 0), at(0.05, 0.14), at(0.13, 0.55), at(0.17, 0.46), at(0.24, 0.62), at(0.33, 0.3), at(0.44, 0.34), at(0.445, 0.56), at(0.61, 0.56), at(0.615, 0.46), at(0.68, 0.46), at(0.76, 0.28), at(1, 0.24), at(1, 0)))
    add(p.brand, ground([at(0, 0.04), at(0.12, 0.22), at(0.2, 0.16), at(0.34, 0.25), at(0.5, 0.13), at(0.64, 0.3), at(0.74, 0.19), at(0.88, 0.36), at(1, 0.22)], H))
    add(mix(p.brand, night, 0.5), ground([at(0, 0.03), at(0.14, 0.04), at(0.3, 0.12), at(0.46, 0.04), at(0.6, 0.14), at(0.72, 0.06), at(0.86, 0.18), at(1, 0.07)], H))
    add(night, rect(floor, H - floor))
  }
  if (o === 'founding') { // the words stand on a wall of the old Najd: a stepped crown and rows of small openings
    add(mix(glow, p.cream, 0.58), rect(0, H))
    const top = (tall ? 560 : 268) * u, w = W / 9, k = w / 8, far = mix(p.brand, p.spark, 0.45), shade = mix(p.brand, p.deep, 0.3)
    const tower = (x: number, wide: number, up: number) => { add(far, poly([x, top - up], [x + wide, top - up], [x + wide, H], [x, H])); for (let i = 0; i < Math.round(wide / (w * 0.62)); i++) add(far, crown(x + i * w * 0.62 - w * 0.04, top - up + 1, k * 0.7)) }
    tower(W * 0.09, w * 2.48, 92 * u); if (tall) tower(W * 0.62, w * 1.86, 180 * u)
    add(p.brand, rect(top, H)); for (let i = 0; i < 9; i++) add(p.brand, crown(i * w, top + 1, k))
    add(shade, rect(top + 30 * u, 8 * u)); add(shade, rect(top + 46 * u, 3 * u))
    const tri = (x: number, y: number, s: number) => poly([x, y - s], [x + s * 0.62, y], [x - s * 0.62, y]), s = 40 * u
    for (let row = 0; row < 2; row++) for (let i = 0; i < (row ? 14 : 15); i++) add((i * 5 + row * 3) % 7 === 2 ? p.spark : night, tri(W * ((i + (row ? 1 : 0.5)) / 15), floor - (row ? 34 : 92) * u, s)) // openings that let in air and light, some with a lamp behind
    add(night, rect(floor, H - floor))
  }
  return m.map(k => ({ ...k, d: b.x || b.y ? shift(k.d, b) : k.d }))
}
const shift = (d: string, b: Box) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, u, v) => `${n(+u + b.x)} ${n(+v + b.y)}`)
/** One stepped tooth of the crown, eight steps wide. */
const crown = (x: number, y: number, k: number) => poly([x + k, y], [x + k, y - k * 1.3], [x + k * 2, y - k * 1.3], [x + k * 2, y - k * 2.6], [x + k * 3, y - k * 2.6], [x + k * 3, y - k * 3.9], [x + k * 5, y - k * 3.9], [x + k * 5, y - k * 2.6], [x + k * 6, y - k * 2.6], [x + k * 6, y - k * 1.3], [x + k * 7, y - k * 1.3], [x + k * 7, y])

/** One small sign of the day, for the design that is made of words. Fills a square box. */
export function daySign(o: Occasion, b: Box, main: string, second: string): Mark[] {
  const r = b.w / 2, x = b.x + r, y = b.y + r, tri = (cx: number, cy: number, s: number) => poly([cx, cy - s], [cx + s * 0.62, cy], [cx - s * 0.62, cy])
  if (o === 'ramadan') return [{ d: moon(x, y, r, 3.4, 30), fill: main }]
  if (o === 'fitr') return [{ d: moon(x, y, r, 2.4, 38), fill: main }]
  if (o === 'adha') return [{ d: disc(x, y, r), fill: mix(second, contrast(second, '#ffffff') > 2 ? '#ffffff' : '#000000', 0.16) }, { d: moon(x, y, r, 10, 28), fill: main }]
  if (o === 'national') return [{ d: spin(moon(x, y + r * 0.4, r * 0.86, 7.38), x, y + r * 0.4, -90), fill: main }, { d: poly([b.x, y + r * 0.56], [b.x + b.w, y + r * 0.56], [b.x + b.w, y + r * 0.7], [b.x, y + r * 0.7]), fill: main }]
  const k = b.w / 6 // founding: one tooth of the crown with an opening
  return [{ d: crown(b.x - k, y + r * 0.9, k), fill: main }, { d: poly([b.x, y + r * 0.62], [b.x + b.w, y + r * 0.62], [b.x + b.w, y + r], [b.x, y + r]), fill: main }, { d: tri(x, y + r * 0.62, k * 1.5), fill: second }]
}

/** Quiet lines, like wind on sand. The same words give the same lines. */
export function lines(b: Box, seed: string, color: string, gap: number, width: number): Mark[] {
  let s = 7; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) % 100003
  const a = (i: number) => ((s * (i * 37 + 11)) % 997) / 997, out: string[] = [], steps = 22
  const f = (x: number, y: number) => Math.sin(x * (2.1 + a(1)) + y * 1.7 + a(2) * 6) * 0.55 + Math.sin(x * (4.3 + a(3) * 2) - y * 2.3 + a(4) * 6) * 0.25 + Math.sin(x * 1.1 + a(5) * 6 + y * 3.1) * 0.5
  for (let y = b.y - gap * 6; y < b.y + b.h + gap * 6; y += gap) {
    const ps: P[] = Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps; return [b.x + b.w * t, y + f(t * (b.w / 60), (y - b.y) / 60) * gap * 2.6] })
    const back = ps.map(([x, v], i): P => [x, v + width * (0.55 + 0.45 * Math.sin(i * 0.9 + y))]).reverse()
    const go = (q: P[]) => q.slice(0, -1).map((p, i) => { const A = q[i - 1] ?? p, C = q[i + 1]!, E = q[i + 2] ?? C; return `C${n(p[0] + (C[0] - A[0]) / 6)} ${n(p[1] + (C[1] - A[1]) / 6)} ${n(C[0] - (E[0] - p[0]) / 6)} ${n(C[1] - (E[1] - p[1]) / 6)} ${n(C[0])} ${n(C[1])}` }).join('')
    out.push(`M${n(ps[0]![0])} ${n(ps[0]![1])}${go(ps)}L${n(back[0]![0])} ${n(back[0]![1])}${go(back)}Z`)
  }
  return [{ d: out.join(''), fill: color }]
}
