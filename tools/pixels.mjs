// Reads PNG files and compares the ink of two pictures. For the tests only.
import { inflateSync } from 'node:zlib'

/** Undoes the line filters of PNG, which a PDF uses too. bytes: how many for one pixel. */
export function unfilter(raw, w, h, bytes) {
  const row = w * bytes, out = new Uint8Array(row * h)
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (row + 1)], from = y * (row + 1) + 1, to = y * row
    for (let i = 0; i < row; i++) {
      const left = i >= bytes ? out[to + i - bytes] : 0, up = y ? out[to + i - row] : 0, corner = y && i >= bytes ? out[to + i - row - bytes] : 0
      const guess = left + up - corner, [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)]
      out[to + i] = raw[from + i] + [0, left, up, (left + up) >> 1, a <= b && a <= c ? left : b <= c ? up : corner][filter]
    }
  }
  return out
}

export function readPng(file) {
  const w = file.readUInt32BE(16), h = file.readUInt32BE(20), bytes = { 2: 3, 6: 4 }[file[25]], packed = []
  let perMetre
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
    const type = file.toString('latin1', at + 4, at + 8)
    if (type === 'IDAT') packed.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)))
    if (type === 'pHYs') perMetre = file.readUInt32BE(at + 8)
  }
  return { w, h, bytes, perMetre, pixels: unfilter(inflateSync(Buffer.concat(packed)), w, h, bytes) }
}

/** How much each pixel differs from the same picture without text. Without a second picture: from white. */
export function inkOf(picture, blank) {
  const { w, h, bytes, pixels } = picture, ink = new Float32Array(w * h)
  if (blank && (blank.w !== w || blank.h !== h)) throw new Error('Two sizes')
  for (let i = 0; i < ink.length; i++) for (let c = 0; c < 3; c++) ink[i] += Math.abs(pixels[i * bytes + c] - (blank ? blank.pixels[i * blank.bytes + c] : 255))
  return { w, h, ink }
}

/** Looks at one line of text in two pictures. alike: 1 is the same pattern. dx, dy: how far one has to be moved. */
export function compare(a, b, [x0, y0, x1, y1], reach = 6) {
  const profile = ({ w, h, ink }, across) => {
    const [from, to, other0, other1] = across ? [x0, x1, y0, y1] : [y0, y1, x0, x1]
    return Array.from({ length: Math.ceil(to - from) + 2 * reach }, (_, i) => {
      let sum = 0
      const n = Math.floor(from) - reach + i
      for (let m = Math.floor(other0); m < other1; m++) { const [x, y] = across ? [n, m] : [m, n]; if (x >= 0 && y >= 0 && x < w && y < h) sum += ink[y * w + x] }
      return sum
    })
  }
  const best = across => {
    const p = profile(a, across), q = profile(b, across)
    let found = { alike: -1, by: 0 }
    for (let by = -reach; by <= reach; by++) {
      const from = Math.max(0, by), to = Math.min(p.length, p.length + by), alike = correlation(p.slice(from, to), q.slice(from - by, to - by))
      if (alike > found.alike + 1e-9 || (alike > found.alike - 1e-9 && Math.abs(by) < Math.abs(found.by))) found = { alike, by }
    }
    return found
  }
  const sideways = best(true), down = best(false)
  return { alike: sideways.alike, dx: sideways.by, dy: down.by }
}

function correlation(p, q) {
  const mean = list => list.reduce((sum, n) => sum + n, 0) / list.length, a = mean(p), b = mean(q)
  let pq = 0, pp = 0, qq = 0
  p.forEach((n, i) => { pq += (n - a) * (q[i] - b); pp += (n - a) ** 2; qq += (q[i] - b) ** 2 })
  return pp && qq ? pq / Math.sqrt(pp * qq) : 0
}
