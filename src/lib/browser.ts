// The only file of the library that needs a browser: it measures text, loads pictures, draws, copies and saves.
import { fontAt, paint, PLAIN, SET_AT, takeFont, type Pen } from './canvas.ts'
import type { Letters } from './design.ts'
import type { Kit } from './layout.ts'
import { oneColour, readLogo, type Logo, type Pixels } from './logo.ts'
import type { ImageItem, Page } from './page.ts'
import { withResolution } from './png.ts'
import type { Signature } from './signature.ts'
import { dirOf } from './text.ts'
import { cutsOf } from './type.ts'

/**
 * One uploaded picture. file: what is saved in the project. middle: where the face is, from 0 to 1. zoom: 1 is as much of
 * the photo as the frame can show, 3 is a third of it. Only a logo has the rest: what was read in it, and the versions in one colour.
 */
export type Loaded = {
  image: CanvasImageSource; w: number; h: number; file: Blob
  middle?: { x: number; y: number }; zoom?: number
  pale?: boolean; logo?: Logo; inks?: Map<string, Loaded>
}
export type Pictures = Map<string, Loaded>

/** A measure is only right once both alphabets are loaded. Call this before the first layout. letters: with these ones, too. */
export async function loadFonts(letters?: Letters): Promise<void> {
  await Promise.all(cutsOf(letters).map(({ family, weight }) => document.fonts.load(fontAt(family, weight), 'هدى Huda 0123')))
}

/** Measures on a canvas. Widths grow evenly with the size, so every text is measured once and remembered. */
export function browserKit(pictures: Pictures): Kit {
  const pen = document.createElement('canvas').getContext('2d', PLAIN)!
  let taken = ''
  const measure = (text: string, font: string): TextMetrics => {
    if (taken !== font) takeFont(pen, (taken = font))
    pen.direction = dirOf(text)
    return pen.measureText(text)
  }
  const remembered = <Value>(value: (measured: TextMetrics) => Value) => {
    const fonts = new Map<string, Map<string, Value>>()
    return (text: string, family: string, weight: number): Value => {
      const font = fontAt(family, weight)
      let known = fonts.get(font)
      if (!known) fonts.set(font, (known = new Map()))
      let found = known.get(text)
      if (found === undefined) known.set(text, (found = value(measure(text, font))))
      return found
    }
  }
  const rise = remembered(({ fontBoundingBoxAscent: up, fontBoundingBoxDescent: down }) => ({ up: up / SET_AT, down: down / SET_AT }))
  return {
    width: remembered(({ width }) => width / SET_AT),
    rise: (family, weight) => rise('x', family, weight),
    ink: remembered(seen => ({
      up: seen.actualBoundingBoxAscent / SET_AT,
      down: seen.actualBoundingBoxDescent / SET_AT,
      left: seen.actualBoundingBoxLeft / SET_AT,
      right: (seen.actualBoundingBoxRight - seen.width) / SET_AT,
    })),
    picture: (name, ink) => pictureOf(pictures, name, ink),
  }
}

/** A picture as it is, or a logo in one colour: that one is made when somebody asks for it, and then kept. */
function pictureOf(pictures: Pictures, name: string, ink?: string): Loaded | undefined {
  const own = pictures.get(name)
  if (!own?.inks || !ink) return own
  let made = own.inks.get(ink)
  if (!made && own.logo) {
    const image = canvasOf(oneColour(own.logo, ink))
    own.inks.set(ink, (made = { image, w: image.width, h: image.height, file: own.file }))
  }
  return made ?? own
}

// ---- drawing

export type DrawOptions = {
  scale?: number        // pixels for one px or mm
  dpi?: number          // instead of scale, for pages in mm
  bleed?: number        // 0 draws the card without the edge that is cut away
}

/** For print there is no transparency: PDF files want none, and Safari changes such pictures in private windows. */
export function draw(
  page: Page,
  pictures: Pictures,
  { dpi, scale = dpi ? dpi / 25.4 : 1, bleed = page.bleed }: DrawOptions = {},
): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), w = (page.w + 2 * bleed) * scale, h = (page.h + 2 * bleed) * scale
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  const pen = canvas.getContext('2d', { ...PLAIN, alpha: false })!
  pen.fillStyle = '#ffffff'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  paint(page, pen as Pen<CanvasImageSource>, { scale, bleed, picture: (name, ink) => pictureOf(pictures, name, ink)?.image })
  // Most pages end in the middle of a pixel. It would stay half white, a light line beside a dark card, so it takes the colour
  // of its neighbour. In a signature the letters stand at the edge, and they would get longer.
  if (page.kind === 'signature') return canvas
  if (canvas.width > w) pen.drawImage(canvas, canvas.width - 2, 0, 1, canvas.height, canvas.width - 1, 0, 1, canvas.height)
  if (canvas.height > h) pen.drawImage(canvas, 0, canvas.height - 2, canvas.width, 1, 0, canvas.height - 1, canvas.width, 1)
  return canvas
}

export async function pngOf(page: Page, pictures: Pictures, options: DrawOptions = {}): Promise<Uint8Array> {
  const png = await bytesOf(draw(page, pictures, options))
  return options.dpi ? withResolution(png, options.dpi) : png
}

/**
 * A picture for a mail: cropped and with its round corners, because mail programs can do neither. It is twice as sharp as
 * it is shown and says so (192 dpi), so a program that respects this shows it in the right size when it is put in by hand.
 */
export async function pictureForMail({ box, crop, radius, src, ink }: ImageItem, pictures: Pictures, type = 'image/png'): Promise<Blob> {
  const pen = penFor(box.w * 2, box.h * 2), { canvas } = pen
  pen.roundRect(0, 0, canvas.width, canvas.height, radius * 2)
  pen.clip()
  pen.drawImage(pictureOf(pictures, src, ink)!.image, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height)
  return type === 'image/png' ? new Blob([withResolution(await bytesOf(canvas), 192) as BlobPart], { type }) : blobOf(canvas, type)
}

/** A picture as it is seen: a logo without its white box, and never the file that somebody uploaded. */
export async function pngFrom({ image, w, h }: Loaded): Promise<Blob> {
  const pen = penFor(w, h)
  pen.drawImage(image, 0, 0, w, h)
  return blobOf(pen.canvas)
}

/** A file as an address that holds the whole file: for a page that is one file. */
export const dataAddress = (file: Blob): Promise<string> => new Promise((done, failed) => {
  const reader = new FileReader()
  reader.onload = () => done(reader.result as string)
  reader.onerror = () => failed(reader.error)
  reader.readAsDataURL(file)
})

function penFor(w: number, h: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', PLAIN)!
  canvas.width = Math.max(1, Math.round(w))
  canvas.height = Math.max(1, Math.round(h))
  pen.imageSmoothingQuality = 'high'
  return pen
}

function canvasOf({ data, width, height }: Pixels): HTMLCanvasElement {
  const pen = penFor(width, height)
  pen.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0)
  return pen.canvas
}

async function bytesOf(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await blobOf(canvas)
  canvas.width = canvas.height = 0 // gives the memory back at once
  return new Uint8Array(await blob.arrayBuffer())
}

const blobOf = (canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob> => new Promise((done, failed) =>
  canvas.toBlob(blob => (blob ? done(blob) : failed(new Error('The browser could not save this picture.'))), type, 0.92))

// ---- pictures from outside

const LONGEST = 1000 // enough for a photo of 40 mm at 600 dpi

/**
 * Every upload is drawn once and saved anew, so nothing hidden stays in it: photos from a phone hold the place where
 * they were taken. ours: a picture out of a project file, which has been through this already. Throws if it is no picture.
 */
export async function loadPicture(file: Blob, ours = false): Promise<Loaded> {
  const image = await imageOf(await forCanvas(file)), w = image.naturalWidth || LONGEST, h = image.naturalHeight || LONGEST
  if (ours && Math.max(w, h) <= LONGEST) return { image, w, h, file }
  const pen = drawnOnce(image, file), size = { w: pen.canvas.width, h: pen.canvas.height }
  const saved = await blobOf(pen.canvas, isSolid(pen) ? 'image/jpeg' : 'image/png')
  pen.canvas.width = pen.canvas.height = 0
  return { image: await imageOf(saved), ...size, file: saved }
}

/**
 * A logo loses its white box and its margin and shows its colours. What is saved is the whole picture, so it is read the same
 * way next time.
 */
export async function loadLogo(file: Blob, ours = false): Promise<Loaded & { logo: Logo }> {
  const pen = drawnOnce(await imageOf(await forCanvas(file)), file)
  const logo = readLogo(pen.getImageData(0, 0, pen.canvas.width, pen.canvas.height))
  const image = canvasOf(logo.own)
  return { image, w: image.width, h: image.height, file: ours ? file : await blobOf(pen.canvas), pale: logo.pale, logo, inks: new Map() }
}

/**
 * A finished logo out of a file, as the canvas that it was before: a browser scales a canvas and a picture file in two ways,
 * and both pages must show the same.
 */
export async function loadMade(file: Blob): Promise<Loaded> {
  const { image, w, h } = await loadPicture(file, true), pen = penFor(w, h)
  pen.drawImage(image, 0, 0)
  return { image: pen.canvas, w, h, file }
}

/** A drawing made of lines (SVG) has no size of its own and becomes as large as we ever need it. */
function drawnOnce(image: HTMLImageElement, file: Blob): CanvasRenderingContext2D {
  const w = image.naturalWidth || LONGEST, h = image.naturalHeight || LONGEST, k = LONGEST / Math.max(w, h)
  const scale = isDrawing(file) ? k : Math.min(1, k), pen = penFor(w * scale, h * scale)
  pen.drawImage(image, 0, 0, pen.canvas.width, pen.canvas.height)
  URL.revokeObjectURL(image.src)
  return pen
}

const isDrawing = (file: Blob): boolean => file.type.startsWith('image/svg')
/**
 * Illustrator puts an element into its drawings that only Illustrator reads. A browser shows such a drawing, but refuses to
 * save anything that was made from it. So that element goes.
 */
async function forCanvas(file: Blob): Promise<Blob> {
  const [start = '', ...parts] = isDrawing(file) ? (await file.text()).split('<foreignObject') : []
  return parts.length
    ? new Blob([start, ...parts.map(part => part.replace(/^[^>]*?(\/>|>[\s\S]*?<\/foreignObject>)/, ''))], { type: file.type })
    : file
}

/**
 * An image element keeps the small file and unpacks it when it is drawn. 200 unpacked photos would take 600 MB. We do not wait for
 * decode(): Chrome answers that only when somebody looks at the tab, and many people open a link behind the page that they are reading.
 */
const imageOf = (file: Blob): Promise<HTMLImageElement> => new Promise((done, failed) => {
  const image = new Image()
  image.onload = () => done(image)
  image.onerror = () => { URL.revokeObjectURL(image.src); failed(new Error('This is not a picture.')) }
  image.src = URL.createObjectURL(file)
})

function isSolid(pen: CanvasRenderingContext2D): boolean {
  const { data } = pen.getImageData(0, 0, pen.canvas.width, pen.canvas.height)
  for (let i = 3; i < data.length; i += 4) if (data[i]! < 255) return false
  return true
}

// ---- to the person

/**
 * Puts exactly our HTML on the clipboard. Selecting and copying the preview would add colours and lose the Outlook rules. So nothing is
 * selected, and Safari does not like that: on a Mac it copies only when somebody answers its question "beforecopy", and on the iPhone it
 * copies and says that it has not. What counts is whether it has come for our words.
 */
export function copy({ html, text }: Pick<Signature, 'html' | 'text'>): boolean {
  let isTaken = false
  const answer = (event: Event): void => event.preventDefault()
  const put = (event: ClipboardEvent): void => {
    event.clipboardData!.setData('text/html', html)
    event.clipboardData!.setData('text/plain', text)
    event.preventDefault()
    isTaken = true
  }
  document.addEventListener('beforecopy', answer)
  document.addEventListener('copy', put, { once: true })
  try { document.execCommand('copy') } finally {
    document.removeEventListener('beforecopy', answer)
    document.removeEventListener('copy', put)
  }
  return isTaken
}

export function save(data: Blob | Uint8Array | string, name: string): void {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data as BlobPart])), link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
