// PNG files: writes the resolution into them, so that a card has its size in millimetres everywhere.
import { crc32, join } from './zip.ts'

type Chunk = { type: string; data: Uint8Array; whole: Uint8Array }
const HEAD = 8 // every PNG starts with the same eight bytes

function chunksOf(png: Uint8Array): Chunk[] {
  const view = new DataView(png.buffer, png.byteOffset, png.length), chunks: Chunk[] = []
  if (png.length < 33 || view.getUint32(0) !== 0x89504e47) throw new Error('This is not a PNG file.')
  for (let at = HEAD; at + 12 <= png.length; ) {
    const length = view.getUint32(at), end = at + 12 + length
    chunks.push({
      type: String.fromCharCode(...png.subarray(at + 4, at + 8)),
      data: png.subarray(at + 8, end - 4),
      whole: png.subarray(at, end),
    })
    at = end
  }
  return chunks
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const whole = new Uint8Array(12 + data.length), view = new DataView(whole.buffer)
  view.setUint32(0, data.length)
  whole.set(new TextEncoder().encode(type), 4)
  whole.set(data, 8)
  view.setUint32(8 + data.length, crc32(whole.subarray(4, 8 + data.length)))
  return whole
}

/** Dots per inch go into a block called pHYs, as dots per metre. sRGB says how the colours are meant. */
export function withResolution(png: Uint8Array, dpi: number): Uint8Array {
  const [head, ...rest] = chunksOf(png), size = new Uint8Array(9), view = new DataView(size.buffer)
  view.setUint32(0, Math.round(dpi / 0.0254))
  view.setUint32(4, Math.round(dpi / 0.0254))
  size[8] = 1 // per metre
  const colours = rest.some(({ type }) => type === 'sRGB' || type === 'iCCP') ? [] : [chunk('sRGB', Uint8Array.of(0))]
  return join([
    png.subarray(0, HEAD),
    head!.whole,
    ...colours,
    chunk('pHYs', size),
    ...rest.filter(({ type }) => type !== 'pHYs').map(c => c.whole),
  ])
}

/** What a PDF needs to take over the packed picture as it is. Nothing for pictures with transparency. */
export function pixelsOf(png: Uint8Array): { w: number; h: number; packed: Uint8Array } | undefined {
  const chunks = chunksOf(png), head = chunks[0]!.data, view = new DataView(head.buffer, head.byteOffset, head.length)
  const [bits, colours, , , interlaced] = head.subarray(8)
  if (bits !== 8 || colours !== 2 || interlaced) return undefined
  return { w: view.getUint32(0), h: view.getUint32(4), packed: join(chunks.filter(c => c.type === 'IDAT').map(c => c.data)) }
}
