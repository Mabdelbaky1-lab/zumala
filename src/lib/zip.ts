// ZIP files, read and written. An .xlsx file is a ZIP too.
import { ListError } from './list-error.ts'

const text = new TextEncoder()

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})
/** before: the number of the bytes that stand before these, when a file is read in steps. */
export function crc32(bytes: Uint8Array, before = 0): number {
  let crc = ~before
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]!) & 255]! ^ (crc >>> 8)
  return ~crc >>> 0
}

const LOCAL = 0x04034b50, CENTRAL = 0x02014b50, END = 0x06054b50
const STORED = 0, DEFLATED = 8

// ---- reading: every number in a file from outside may be a lie, so each one is checked before it is used

const MOST_FILES = 5_000
const MOST_BYTES = 80_000_000 // unpacked, all files together. A tiny file can otherwise unpack to gigabytes.

export type Zip = { names: string[]; read(name: string): Promise<Uint8Array | undefined> }

export function openZip(bytes: Uint8Array, mostBytes = MOST_BYTES): Zip {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  let end = bytes.length - 22
  while (end >= 0 && end > bytes.length - 66_000 && view.getUint32(end, true) !== END) end--
  if (end < 0 || view.getUint32(end, true) !== END) throw new ListError('broken')
  const count = view.getUint16(end + 10, true)
  if (count > MOST_FILES) throw new ListError('big')

  const files = new Map<string, { at: number; size: number; method: number; counted: number }>()
  let at = view.getUint32(end + 16, true), budget = mostBytes
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== CENTRAL) throw new ListError('broken')
    if (view.getUint16(at + 8, true) & 1) throw new ListError('locked')
    const nameLength = view.getUint16(at + 28, true)
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength))
    files.set(name.replaceAll('\\', '/'), {
      method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), at: view.getUint32(at + 42, true), counted: 0,
    })
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }

  async function read(name: string): Promise<Uint8Array | undefined> {
    const file = files.get(name)
    if (!file) return undefined
    if (file.at + 30 > bytes.length || view.getUint32(file.at, true) !== LOCAL) throw new ListError('broken')
    const start = file.at + 30 + view.getUint16(file.at + 26, true) + view.getUint16(file.at + 28, true)
    if (start + file.size > bytes.length) throw new ListError('broken')
    const packed = bytes.subarray(start, start + file.size)
    if (file.method !== STORED && file.method !== DEFLATED) throw new ListError('broken')
    const data = file.method === STORED ? packed : await unpack(packed, budget + file.counted)
    budget -= data.length - file.counted // a sheet that is read again, now with its hidden rows, counts once
    file.counted = data.length
    if (budget < 0) throw new ListError('big')
    return data
  }
  return { names: [...files.keys()], read }
}

/** Counts while it unpacks and stops at the limit. The size that the file claims is never trusted. */
async function unpack(packed: Uint8Array, limit: number): Promise<Uint8Array> {
  const parts: Uint8Array[] = []
  let size = 0
  try {
    const reader = new Blob([packed as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      size += next.value.length
      if (size > limit) { await reader.cancel(); throw new ListError('big') }
      parts.push(next.value)
    }
  } catch (error) { throw error instanceof ListError ? error : new ListError('broken') }
  return join(parts)
}

// ---- writing

export type FileOut = { name: string; data: Uint8Array | string | Blob }

const STEP = 4 << 20

/** Lets the page breathe between two steps, so that the progress bar moves and Cancel works. Also in a hidden window. */
export const pause = (): Promise<void> => new Promise(done => {
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => { port1.close(); done() }
  port2.postMessage(0)
})

/** In steps, so that the page can breathe: 80 MB of cards in one go would hold it up for two thirds of a second on a slow phone. */
async function crcOf(file: Blob): Promise<number> {
  let crc = 0
  for (let at = 0; at < file.size; at += STEP) {
    if (at) await pause()
    crc = crc32(new Uint8Array(await file.slice(at, at + STEP).arrayBuffer()), crc)
  }
  return crc
}

/** Takes one file at a time and hands it to a Blob, so 200 cards are never in memory together. */
export class ZipWriter {
  private parts: Blob[] = []
  private directory: Uint8Array[] = []
  private size = 0

  async add({ name, data }: FileOut): Promise<void> {
    const raw = new Blob([data as BlobPart]) // a file that is a Blob already is not copied
    const pack = !/\.(png|jpe?g|pdf|xlsx|woff2|zumala)$/i.test(name) // these are packed already, and a second time only costs time
    const body = pack ? new Blob([await squeeze(raw, 'deflate-raw') as BlobPart]) : raw, path = text.encode(name)
    if (this.size + body.size > 0xffff_0000 || this.directory.length > 60_000) throw new Error('This ZIP is too big.')

    const head = new DataView(new ArrayBuffer(30))
    head.setUint32(0, LOCAL, true)
    head.setUint16(4, 20, true)
    head.setUint16(6, 0x0800, true) // the file name is UTF-8
    head.setUint16(8, pack ? DEFLATED : STORED, true)
    head.setUint32(10, dosTime(new Date()), true)
    head.setUint32(14, await crcOf(raw), true)
    head.setUint32(18, body.size, true)
    head.setUint32(22, raw.size, true)
    head.setUint16(26, path.length, true)

    const entry = new Uint8Array(46 + path.length), view = new DataView(entry.buffer)
    view.setUint32(0, CENTRAL, true)
    view.setUint16(4, 20, true)
    entry.set(new Uint8Array(head.buffer, 4, 26), 6) // both headers hold the same 26 bytes
    view.setUint32(42, this.size, true)
    entry.set(path, 46)

    this.parts.push(new Blob([head.buffer, path as BlobPart, body]))
    this.directory.push(entry)
    this.size += 30 + path.length + body.size
  }

  finish(): Blob {
    const end = new DataView(new ArrayBuffer(22)), list = join(this.directory)
    end.setUint32(0, END, true)
    end.setUint16(8, this.directory.length, true)
    end.setUint16(10, this.directory.length, true)
    end.setUint32(12, list.length, true)
    end.setUint32(16, this.size, true)
    return new Blob([...this.parts, list as BlobPart, end.buffer], { type: 'application/zip' })
  }
}

const dosTime = (d: Date): number =>
  ((d.getFullYear() - 1980) << 25) | ((d.getMonth() + 1) << 21) | (d.getDate() << 16) |
  (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)

// ---- bytes

export const squeeze = async (bytes: Uint8Array | Blob, kind: 'deflate' | 'deflate-raw'): Promise<Uint8Array> =>
  new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream(kind))).arrayBuffer())

export function join(parts: Uint8Array[]): Uint8Array {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) { all.set(part, at); at += part.length }
  return all
}
