// Reads PNG files and compares the ink of two pictures. For the tests only.
import { inflateSync } from 'node:zlib'

/** Undoes the line filters of PNG, which a PDF uses too. bytes: how many for one pixel. */
export function unfilter(raw, w, h, bytes) {
  const row = w * bytes, out = new Uint8Array(row * h)
  for (let y = 0; y < h; y++) {
    const from = y * (row + 1) + 1, to = y * row, before = y ? to - row : -1
    out.set(raw.subarray(from, from + row), to)
    switch (raw[from - 1]) {
      case 1: for (let i = bytes; i < row; i++) out[to + i] += out[to + i - bytes]; break
      case 2: if (y) for (let i = 0; i < row; i++) out[to + i] += out[before + i]; break
      case 3: for (let i = 0; i < row; i++) out[to + i] += ((i < bytes ? 0 : out[to + i - bytes]) + (y ? out[before + i] : 0)) >> 1; break
      case 4: for (let i = 0; i < row; i++) {
        const left = i < bytes ? 0 : out[to + i - bytes]
        const up = y ? out[before + i] : 0
        const corner = y && i >= bytes ? out[before + i - bytes] : 0
        const a = Math.abs(up - corner), b = Math.abs(left - corner), c = Math.abs(left + up - 2 * corner)
        out[to + i] += a <= b && a <= c ? left : b <= c ? up : corner
      }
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

/** The ink at each point of a picture: how much it differs from the same picture without text. Without a second picture: from white. */
export function inkOf({ w, h, bytes, pixels }, blank) {
  if (blank && (blank.w !== w || blank.h !== h)) throw new Error('Two sizes')
  return (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 0
    const n = y * w + x
    let ink = 0
    for (let c = 0; c < 3; c++) ink += Math.abs(pixels[n * bytes + c] - (blank ? blank.pixels[n * blank.bytes + c] : 255))
    return ink
  }
}

const REACH = 6 // so many pixels a line is looked for around its place

/**
 * Looks for one line of text in two pictures. area: [left, top, right, bottom]. alike: 1 is the same pattern of ink. dx, dy:
 * how far one has to be moved.
 */
export function compare(a, b, area) {
  const p = sumsOf(a, area), q = sumsOf(b, area), sideways = bestMove(p.columns, q.columns), down = bestMove(p.rows, q.rows)
  return { alike: sideways.alike, dx: sideways.by, dy: down.by }
}

/** How much of the ink differs, as a share of all ink in b: 0 means the same letters in the same place. */
export function difference(a, b, [left, top, right, bottom]) {
  let wrong = 0, all = 0
  for (let y = Math.floor(top); y < bottom; y++) for (let x = Math.floor(left); x < right; x++) {
    const ink = b(x, y)
    wrong += Math.abs(a(x, y) - ink)
    all += ink
  }
  return all ? wrong / all : Infinity
}

/** The ink of an area, added up for each column and for each row, and a little beyond its ends. */
function sumsOf(ink, [left, top, right, bottom]) {
  const sums = length => Array(Math.ceil(length) + 2 * REACH).fill(0)
  const columns = sums(right - left)
  const rows = sums(bottom - top)
  const x0 = Math.floor(left)
  const y0 = Math.floor(top)
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < columns.length; x++) {
    const X = x0 - REACH + x, Y = y0 - REACH + y, inColumns = Y >= y0 && Y < bottom, inRows = X >= x0 && X < right
    if (!inColumns && !inRows) continue
    const here = ink(X, Y)
    if (inColumns) columns[x] += here
    if (inRows) rows[y] += here
  }
  return { columns, rows }
}

function bestMove(p, q) {
  let best = { alike: -1, by: 0 }
  for (let by = -REACH; by <= REACH; by++) {
    const from = Math.max(0, by)
    const to = Math.min(p.length, p.length + by)
    const alike = correlation(p.slice(from, to), q.slice(from - by, to - by))
    if (alike > best.alike + 1e-9 || (alike > best.alike - 1e-9 && Math.abs(by) < Math.abs(best.by))) best = { alike, by }
  }
  return best
}

function correlation(p, q) {
  const mean = list => list.reduce((sum, n) => sum + n, 0) / list.length, a = mean(p), b = mean(q)
  let pq = 0, pp = 0, qq = 0
  p.forEach((n, i) => { pq += (n - a) * (q[i] - b); pp += (n - a) ** 2; qq += (q[i] - b) ** 2 })
  return pp && qq ? pq / Math.sqrt(pp * qq) : 0
}
