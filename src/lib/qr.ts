// Text -> QR code (ISO/IEC 18004), byte mode, all 40 sizes. The tables are the ones of the standard.
/*
 * The structure of this file follows the QR Code generator library.
 * Copyright (c) Project Nayuki. (MIT License)
 * https://www.nayuki.io/page/qr-code-generator-library
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files
 * (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge,
 * publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so,
 * subject to the following conditions:
 * - The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
 * - The Software is provided "as is", without warranty of any kind, express or implied, including but not limited to the warranties of
 *   merchantability, fitness for a particular purpose and noninfringement. In no event shall the authors or copyright holders be liable
 *   for any claim, damages or other liability, whether in an action of contract, tort or otherwise, arising from, out of or in connection
 *   with the Software or the use or other dealings in the Software.
 */

type Level = 'L' | 'M' | 'Q' | 'H' // how much of the code may be dirty or damaged: 7, 15, 25 or 30 %

/** bits: how the level is written into the code. For sizes 1 to 40: check bytes in one block, and number of blocks. */
const LEVELS: Record<Level, { bits: number; check: number[]; blocks: number[] }> = {
  L: {
    bits: 1,
    check: list('7 10 15 20 26 18 20 24 30 18 20 24 26 30 22 24 28 30 28 28 28 28 30 30 26 28 30 30 30 30 30 30 30 30 30 30 30 30 30 30'),
    blocks: list('1 1 1 1 1 2 2 2 2 4 4 4 4 4 6 6 6 6 7 8 8 9 9 10 12 12 12 13 14 15 16 17 18 19 19 20 21 22 24 25'),
  },
  M: {
    bits: 0,
    check: list('10 16 26 18 24 16 18 22 22 26 30 22 22 24 24 28 28 26 26 26 26 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28 28'),
    blocks: list('1 1 1 2 2 4 4 4 5 5 5 8 9 9 10 10 11 13 14 16 17 17 18 20 21 23 25 26 28 29 31 33 35 37 38 40 43 45 47 49'),
  },
  Q: {
    bits: 3,
    check: list('13 22 18 26 18 24 18 22 20 24 28 26 24 20 30 24 28 28 26 30 28 30 30 30 30 28 30 30 30 30 30 30 30 30 30 30 30 30 30 30'),
    blocks: list('1 1 2 2 4 4 6 6 8 8 8 10 12 16 12 17 16 18 21 20 23 23 25 27 29 34 34 35 38 40 43 45 48 51 53 56 59 62 65 68'),
  },
  H: {
    bits: 2,
    check: list('17 28 22 16 22 28 26 26 24 28 24 28 22 24 24 30 28 28 26 28 30 24 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30 30'),
    blocks: list('1 1 2 4 4 4 5 6 8 8 11 11 16 16 18 16 19 21 25 25 25 34 30 32 35 37 40 42 45 48 51 54 57 60 63 66 70 74 77 81'),
  },
}
function list(numbers: string): number[] { return numbers.split(' ').map(Number) }

/** The squares of the code, dark or light. Nothing when the text is longer than the largest code can hold: 2,331 bytes. */
export function qr(text: string, level: Level = 'M'): boolean[][] | undefined {
  const bytes = new TextEncoder().encode(text), { check, blocks } = LEVELS[level]
  const room = (size: number) => Math.floor(squares(size) / 8) - check[size - 1]! * blocks[size - 1]!
  const lengthBits = (size: number) => (size < 10 ? 8 : 16)
  let size = 1
  while (size <= 40 && 4 + lengthBits(size) + bytes.length * 8 > room(size) * 8) size++
  if (size > 40) return undefined

  const bits: number[] = [], put = (value: number, count: number) => { while (count--) bits.push((value >>> count) & 1) }
  put(4, 4) // byte mode
  put(bytes.length, lengthBits(size))
  for (const byte of bytes) put(byte, 8)
  put(0, Math.min(4, room(size) * 8 - bits.length))
  put(0, -bits.length & 7)
  const data = Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2))
  for (let filler = 0xec; data.length < room(size); filler ^= 0xec ^ 0x11) data.push(filler)
  return draw(size, level, withCheckBytes(data, size, check[size - 1]!, blocks[size - 1]!))
}

/** How many squares are free for data in a code of this size. */
function squares(size: number): number {
  let free = (16 * size + 128) * size + 64
  if (size >= 2) {
    const marks = Math.floor(size / 7) + 2
    free -= (25 * marks - 10) * marks - 55
  }
  return size >= 7 ? free - 36 : free
}

// ---- check bytes (Reed-Solomon): they let a reader repair a scratched code

function multiply(a: number, b: number): number {
  let product = 0
  for (let bit = 7; bit >= 0; bit--) product = (product << 1) ^ ((product >>> 7) * 0x11d) ^ (((b >>> bit) & 1) * a)
  return product
}

function divisorOf(length: number): number[] {
  const divisor = new Array<number>(length).fill(0)
  divisor[length - 1] = 1
  for (let i = 0, root = 1; i < length; i++, root = multiply(root, 2))
    for (let j = 0; j < length; j++) divisor[j] = multiply(divisor[j]!, root) ^ (divisor[j + 1] ?? 0)
  return divisor
}

function remainder(data: number[], divisor: number[]): number[] {
  const rest = new Array<number>(divisor.length).fill(0)
  for (const byte of data) {
    const factor = byte ^ rest.shift()!
    rest.push(0)
    divisor.forEach((part, i) => { rest[i]! ^= multiply(part, factor) })
  }
  return rest
}

/** Cuts the data into blocks, adds the check bytes and mixes the blocks, so that one stain never hits one block alone. */
function withCheckBytes(data: number[], size: number, check: number, count: number): number[] {
  const total = Math.floor(squares(size) / 8), short = count - (total % count), length = Math.floor(total / count) - check
  const divisor = divisorOf(check), blocks: number[][] = []
  for (let i = 0, at = 0; i < count; i++) blocks.push(data.slice(at, (at += length + (i < short ? 0 : 1))))
  const checks = blocks.map(block => remainder(block, divisor)), mixed: number[] = []
  for (let i = 0; i <= length; i++) for (const block of blocks) if (i < block.length) mixed.push(block[i]!)
  for (let i = 0; i < check; i++) for (const block of checks) mixed.push(block[i]!)
  return mixed
}

// ---- drawing

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

function draw(size: number, level: Level, data: number[]): boolean[][] {
  const across = size * 4 + 17, dark = grid(across), fixed = grid(across)
  const set = (x: number, y: number, on: boolean) => {
    dark[y]![x] = on
    fixed[y]![x] = true
  }

  for (let i = 0; i < across; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  for (const [cx, cy] of [[3, 3], [across - 4, 3], [3, across - 4]] as const) // the three big corner marks
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const ring = Math.max(Math.abs(x), Math.abs(y)), inside = cx + x >= 0 && cx + x < across && cy + y >= 0 && cy + y < across
      if (inside) set(cx + x, cy + y, ring !== 2 && ring !== 4)
    }
  const marks = markPlaces(size, across), last = marks.length - 1
  marks.forEach((cx, i) => marks.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return // a corner mark is there already
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1)
  }))
  if (size >= 7) {
    let rest = size
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25)
    const bits = (size << 12) | rest
    for (let i = 0; i < 18; i++) {
      const a = across - 11 + (i % 3), b = Math.floor(i / 3), on = ((bits >>> i) & 1) === 1
      set(a, b, on); set(b, a, on)
    }
  }
  writeFormat(0) // keeps the place free

  let next = 0 // the data runs in a zigzag, two columns at a time, from the lower right corner
  for (let right = across - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < across; step++) for (const x of [right, right - 1]) {
      const y = ((right + 1) & 2) === 0 ? across - 1 - step : step
      if (fixed[y]![x] || next >= data.length * 8) continue
      dark[y]![x] = ((data[next >>> 3]! >>> (7 - (next & 7))) & 1) === 1
      next++
    }
  }

  const flip = (mask: number) => {
    for (let y = 0; y < across; y++) {
      for (let x = 0; x < across; x++) if (!fixed[y]![x] && MASKS[mask]!(x, y)) dark[y]![x] = !dark[y]![x]
    }
  }
  let best = 0, fewest = Infinity
  for (let mask = 0; mask < 8; mask++) { // the pattern that is easiest to read wins
    flip(mask); writeFormat(mask)
    const points = penalty(dark)
    if (points < fewest) [fewest, best] = [points, mask]
    flip(mask)
  }
  flip(best); writeFormat(best)
  return dark

  function writeFormat(mask: number): void {
    const value = (LEVELS[level].bits << 3) | mask
    let rest = value
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537)
    const bits = ((value << 10) | rest) ^ 0x5412, on = (i: number) => ((bits >>> i) & 1) === 1
    for (let i = 0; i < 6; i++) set(8, i, on(i))
    set(8, 7, on(6)); set(8, 8, on(7)); set(7, 8, on(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, on(i))
    for (let i = 0; i < 8; i++) set(across - 1 - i, 8, on(i))
    for (let i = 8; i < 15; i++) set(8, across - 15 + i, on(i))
    set(8, across - 8, true)
  }
}
const grid = (across: number): boolean[][] => Array.from({ length: across }, () => new Array<boolean>(across).fill(false))

function markPlaces(size: number, across: number): number[] {
  if (size === 1) return []
  const count = Math.floor(size / 7) + 2, step = Math.floor((size * 8 + count * 3 + 5) / (count * 4 - 4)) * 2
  return [6, ...Array.from({ length: count - 1 }, (_, i) => across - 7 - (count - 2 - i) * step)]
}

/** Points against a pattern: long runs, full blocks, shapes that look like a corner mark, too much dark or light. */
function penalty(dark: boolean[][]): number {
  const across = dark.length
  let points = 0, darkSquares = 0
  for (const at of [(a: number, b: number) => dark[a]![b]!, (a: number, b: number) => dark[b]![a]!]) // rows, then columns
    for (let a = 0; a < across; a++) {
      const runs = [across] // lengths of light, dark, light … The empty border counts as one long light run.
      let colour = false
      for (let b = 0; b < across; b++) {
        if (at(a, b) !== colour) {
          colour = !colour
          runs.push(0)
        }
        runs[runs.length - 1]!++
      }
      if (colour) runs.push(across)
      else runs[runs.length - 1]! += across
      runs.forEach((run, i) => {
        const inside = i === 0 || i === runs.length - 1 ? run - across : run
        if (inside >= 5) points += inside - 2
        const [b, c, d, e, f] = runs.slice(i, i + 5), n = b!
        const cornerMark = i % 2 === 1 && f !== undefined && c === n && d === n * 3 && e === n && f === n
        if (cornerMark) {
          const before = runs[i - 1]!, after = runs[i + 5]!
          points += (before >= n * 4 && after >= n ? 40 : 0) + (after >= n * 4 && before >= n ? 40 : 0)
        }
      })
    }
  for (let y = 0; y < across; y++) for (let x = 0; x < across; x++) {
    const here = dark[y]![x]!
    if (here) darkSquares++
    if (y && x && here === dark[y]![x - 1] && here === dark[y - 1]![x] && here === dark[y - 1]![x - 1]) points += 3
  }
  return points + (Math.ceil(Math.abs(darkSquares * 20 - across * across * 10) / (across * across)) - 1) * 10
}
