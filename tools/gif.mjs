// Makes a moving picture out of single ones. One palette for all of them, and of each picture only the part that has changed.
import { readPng } from './pixels.mjs'

const COLOURS = 255, CLEAR = 255 // the last number of the palette stands for "as before"

/** frames: PNG pictures of one size, and how long each is seen. width: of the result. It goes on for ever. */
export function gif(frames, width) {
  const pictures = frames.map(({ png }) => smaller(readPng(png), width)), { h } = pictures[0]
  const palette = paletteOf(pictures), numberOf = nearest(palette)
  const shown = []
  let before
  for (const [i, picture] of pictures.entries()) {
    const now = numbersOf(picture, numberOf), box = before ? changed(before, now, width) : { x: 0, y: 0, w: width, h }
    if (box) shown.push({ box, ms: frames[i].ms, pixels: cut(now, before, box, width) })
    else shown.at(-1).ms += frames[i].ms
    before = now
  }
  return Buffer.concat([
    Buffer.from('GIF89a'), Buffer.from([...two(width), ...two(h), 0xf7, 0, 0]),
    Buffer.from(Array.from({ length: 256 }, (_, i) => palette[i] ?? [0, 0, 0]).flat()),
    Buffer.from([0x21, 0xff, 11]), Buffer.from('NETSCAPE2.0'), Buffer.from([3, 1, 0, 0, 0]),
    ...shown.flatMap(({ box, ms, pixels }) => [
      Buffer.from([0x21, 0xf9, 4, 0b101, ...two(Math.round(ms / 10)), CLEAR, 0]), // it stays below the next one
      Buffer.from([0x2c, ...two(box.x), ...two(box.y), ...two(box.w), ...two(box.h), 0, 8]),
      packed(pixels),
    ]),
    Buffer.from([0x3b]),
  ])
}
const two = n => [n & 255, n >> 8]

/** Every new pixel is the mean of the area that it covers. */
function smaller({ w, h, bytes, pixels }, width) {
  const step = w / width, height = Math.round(h / step), out = new Uint8Array(width * height * 3)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const sum = [0, 0, 0], [left, right, top, bottom] = [x * step, Math.min(w, (x + 1) * step), y * step, Math.min(h, (y + 1) * step)]
    let all = 0
    for (let Y = Math.floor(top); Y < bottom; Y++) for (let X = Math.floor(left); X < right; X++) {
      const share = (Math.min(X + 1, right) - Math.max(X, left)) * (Math.min(Y + 1, bottom) - Math.max(Y, top)), at = (Y * w + X) * bytes
      all += share
      for (let i = 0; i < 3; i++) sum[i] += pixels[at + i] * share
    }
    sum.forEach((value, i) => { out[(y * width + x) * 3 + i] = Math.round(value / all) })
  }
  return { h: height, pixels: out }
}

const keyOf = (pixels, at) => (pixels[at] << 16) | (pixels[at + 1] << 8) | pixels[at + 2]

/** Cuts the box of all colours again and again where it is most uneven, so large areas of one colour get exactly this colour. */
function paletteOf(pictures) {
  const count = new Map()
  for (const { pixels } of pictures) for (let at = 0; at < pixels.length; at += 3) {
    const key = keyOf(pixels, at)
    count.set(key, (count.get(key) ?? 0) + 1)
  }
  const boxOf = colours => {
    const all = colours.reduce((sum, { n }) => sum + n, 0)
    const mean = [0, 1, 2].map(i => colours.reduce((sum, { rgb, n }) => sum + rgb[i] * n, 0) / all)
    const uneven = mean.map((middle, i) => colours.reduce((sum, { rgb, n }) => sum + (rgb[i] - middle) ** 2 * n, 0))
    const worst = Math.max(...uneven)
    return { colours, mean, worst, side: uneven.indexOf(worst) }
  }
  const boxes = [boxOf([...count].map(([key, n]) => ({ rgb: [key >> 16, (key >> 8) & 255, key & 255], n })))]
  while (boxes.length < COLOURS) {
    const next = boxes.reduce((a, b) => (b.worst > a.worst ? b : a)), { colours, mean, side } = next
    if (!next.worst) break
    boxes.splice(boxes.indexOf(next), 1,
      boxOf(colours.filter(({ rgb }) => rgb[side] <= mean[side])), boxOf(colours.filter(({ rgb }) => rgb[side] > mean[side])))
  }
  return boxes.map(({ mean }) => mean.map(Math.round))
}

function nearest(palette) {
  const known = new Map()
  return key => {
    if (!known.has(key)) {
      const [r, g, b] = [key >> 16, (key >> 8) & 255, key & 255]
      let best = Infinity, number = 0
      palette.forEach((colour, i) => {
        const far = (colour[0] - r) ** 2 + (colour[1] - g) ** 2 + (colour[2] - b) ** 2
        if (far < best) { best = far; number = i }
      })
      known.set(key, number)
    }
    return known.get(key)
  }
}
const numbersOf = ({ pixels }, numberOf) => Uint8Array.from({ length: pixels.length / 3 }, (_, i) => numberOf(keyOf(pixels, i * 3)))

/** The smallest box around everything that is different. */
function changed(before, now, width) {
  let left = Infinity, right = -1, top = Infinity, bottom = -1
  now.forEach((number, i) => {
    if (number === before[i]) return
    const x = i % width, y = Math.floor(i / width)
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = y
  })
  return right < 0 ? undefined : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 }
}
const cut = (now, before, { x, y, w, h }, width) => Uint8Array.from({ length: w * h }, (_, i) => {
  const at = (y + Math.floor(i / w)) * width + x + (i % w)
  return now[at] === before?.[at] ? CLEAR : now[at]
})

/** LZW as GIF wants it: every row of numbers that was seen before gets a number of its own, until there are 4,096. */
function packed(pixels) {
  const START = 256, END = 257, bytes = []
  let known = new Map(), size = 9, held = 0, bits = 0
  const put = code => {
    held |= code << bits
    for (bits += size; bits >= 8; bits -= 8) { bytes.push(held & 255); held >>>= 8 }
  }
  put(START)
  let row = pixels[0]
  for (let i = 1; i < pixels.length; i++) {
    const key = row * 256 + pixels[i], longer = known.get(key)
    if (longer !== undefined) { row = longer; continue }
    put(row)
    const next = END + 1 + known.size
    if (next < 4096) {
      known.set(key, next)
      if (next === 1 << size) size++
    } else {
      put(START)
      known = new Map()
      size = 9
    }
    row = pixels[i]
  }
  put(row)
  put(END)
  if (bits) bytes.push(held & 255)
  const blocks = []
  for (let at = 0; at < bytes.length; at += 255) blocks.push(Math.min(255, bytes.length - at), ...bytes.slice(at, at + 255))
  return Buffer.from([...blocks, 0])
}
