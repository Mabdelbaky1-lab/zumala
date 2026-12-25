// Shapes for all drawings, as closed outlines with the commands M, L, C and Z only. A circle is four curves, and a line is an
// outline with a thickness. So the screen, the picture and the print file draw the very same shape in every size.
export type Point = [x: number, y: number]

export const point = (x: number, y: number): string => `${+x.toFixed(2)} ${+y.toFixed(2)}`
export const poly = (...points: Point[]): string => `M${points.map(([x, y]) => point(x, y)).join('L')}Z`
export const rect = (x: number, y: number, w: number, h: number): string => poly([x, y], [x + w, y], [x + w, y + h], [x, y + h])

const HANDLE = 0.5522847 // of the radius: four curves with handles of this length are a circle
/** Half an ellipse from its top to its bottom; side 1 bends to the right, -1 to the left. up: from the bottom to the top. */
export function half(x: number, y: number, rx: number, ry: number, side: 1 | -1, up = false): string {
  const s = rx * side, r = up ? -ry : ry
  const first = [point(x + s * HANDLE, y - r), point(x + s, y - r * HANDLE), point(x + s, y)]
  const second = [point(x + s, y + r * HANDLE), point(x + s * HANDLE, y + r), point(x, y + r)]
  return `C${first.join(' ')}C${second.join(' ')}`
}
export const disc = (x: number, y: number, r: number): string => `M${point(x, y - r)}${half(x, y, r, r, 1)}${half(x, y, r, r, -1, true)}Z`
/** The inner edge runs the other way round, so it is a hole. */
export const ring = (x: number, y: number, r: number, width: number): string => {
  const inner = r - width / 2
  return `${disc(x, y, r + width / 2)}M${point(x, y - inner)}${half(x, y, inner, inner, -1)}${half(x, y, inner, inner, 1, true)}Z`
}

/** Points along a curve from a to d, for lines that bend. */
export const curve = (a: Point, b: Point, c: Point, d: Point, steps = 14): Point[] => Array.from({ length: steps + 1 }, (_, i) => {
  const t = i / steps, u = 1 - t, on = (k: 0 | 1) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]
  return [on(0), on(1)]
})

/** A line with a thickness. closed: it runs back to where it began, so it has an outer and an inner edge. */
export function stroke(points: Point[], width: number, closed = false): string {
  const last = points.length - 1
  const across = ([ax, ay]: Point, [bx, by]: Point): Point => {
    const long = Math.hypot(bx - ax, by - ay) || 1
    return [-(by - ay) / long, (bx - ax) / long]
  }
  const edges = points.map((here, i) => {
    const before = closed || i > 0 ? across(points[i ? i - 1 : last]!, here) : across(here, points[1]!)
    const after = closed || i < last ? across(here, points[i < last ? i + 1 : 0]!) : before
    // A sharp corner is cut before it becomes a spike
    const x = before[0] + after[0], y = before[1] + after[1], reach = (width / 2) * Math.min(2.2, 2 / Math.max(0.2, x * x + y * y))
    return { one: [here[0] + x * reach, here[1] + y * reach] as Point, other: [here[0] - x * reach, here[1] - y * reach] as Point }
  })
  const one = edges.map(edge => edge.one), other = edges.map(edge => edge.other).reverse()
  return closed ? poly(...one) + poly(...other) : poly(...one, ...other)
}

/**
 * Eight points and eight notches. notch: how far in, as a share of the radius; the usual one makes two squares, one turned on
 * the other.
 */
export const star = (x: number, y: number, r: number, notch = 0.7654): Point[] => Array.from({ length: 16 }, (_, i) => {
  const angle = (i * Math.PI) / 8 - Math.PI / 2, far = i % 2 ? r * notch : r
  return [x + far * Math.cos(angle), y + far * Math.sin(angle)]
})

export const mirror = (points: Point[]): Point[] => points.map(([x, y]) => [-x, y])
/** Sizes an outline, turns it around the point 0 0 and moves it. */
export function put(d: string, x: number, y: number, size = 1, degrees = 0): string {
  const angle = (degrees * Math.PI) / 180, c = Math.cos(angle) * size, s = Math.sin(angle) * size
  return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, u, v) => point(x + u * c - v * s, y + u * s + v * c))
}
