// Painter 1: Page -> canvas. The screen, the PNG files and the pages of the PDF are all this one loop.
import { stepsOf, type Item, type Page, type TextItem } from './page.ts'

/**
 * Letters are always set at this size and then scaled. Some fonts change their shape with the size, and here they
 * cannot. The kit measures at this size too, so a line is exactly as wide as the layout thinks it is.
 */
export const SET_AT = 200
export const fontAt = (family: string, weight: number): string => `${weight} ${SET_AT}px ${family}`
/**
 * Measuring and drawing take a font in the same way, or a line would not be as wide as the layout thinks. The last setting
 * lets a line be shaped as a whole: an Arabic font can have a narrow space of its own, and Chrome would leave it out where Safari uses it.
 */
export const takeFont = (pen: Pick<Pen, 'font' | 'textAlign' | 'textBaseline' | 'textRendering'>, font: string): void => {
  Object.assign(pen, { font, textAlign: 'left', textBaseline: 'alphabetic', textRendering: 'optimizeLegibility' })
}

/**
 * canvas.getContext('2d', PLAIN), for every canvas. The processor draws then and not the graphics card: Chrome's card
 * painted a wrong letter in 2 of 12 large sheets, the processor in 0 of 16.
 */
export const PLAIN: CanvasRenderingContext2DSettings = { willReadFrequently: true }

/** The few canvas calls we use. A test hands in a pen that only writes down what it is told. */
export interface Pen<Picture = unknown> {
  font: string; fillStyle: unknown; strokeStyle: unknown; lineWidth: number; lineCap: string; lineJoin: string; globalAlpha: number
  textAlign: string; textBaseline: string; textRendering: string; direction: string
  save(): void; restore(): void; translate(x: number, y: number): void; scale(x: number, y: number): void
  beginPath(): void; closePath(): void; clip(): void; fill(): void; stroke(): void
  moveTo(x: number, y: number): void; lineTo(x: number, y: number): void
  bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number): void
  createLinearGradient(x: number, y: number, toX: number, toY: number): { addColorStop(at: number, colour: string): void }
  rect(x: number, y: number, w: number, h: number): void
  roundRect(x: number, y: number, w: number, h: number, r: number): void
  fillText(text: string, x: number, y: number): void
  drawImage(p: Picture, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): void
}

type Tools<Picture> = {
  scale: number                                               // pixels for one px or mm of the page
  bleed?: number                                              // how much around the page is drawn. All of it, or 0 for the card alone.
  picture(name: string, ink?: string): Picture | undefined    // ink: the same picture in one colour
}

export function paint<Picture>(page: Page, pen: Pen<Picture>, tools: Tools<Picture>): void {
  const { scale, bleed = page.bleed } = tools
  pen.save()
  pen.translate(bleed * scale, bleed * scale)
  for (const item of page.items) {
    pen.save()
    paintItem(item, pen, tools)
    pen.restore()
  }
  pen.restore()
}

function paintItem<Picture>(item: Item, pen: Pen<Picture>, { scale, picture }: Tools<Picture>): void {
  const x = item.box.x * scale, y = item.box.y * scale, w = item.box.w * scale, h = item.box.h * scale
  const frame = (radius: number) => { pen.beginPath(); pen.roundRect(x, y, w, h, radius * scale) }
  switch (item.kind) {
    case 'shape':
      pen.fillStyle = item.fill
      if (item.to) {
        const fade = pen.createLinearGradient(x, y, x, y + h)
        fade.addColorStop(0, item.fill)
        fade.addColorStop(1, item.to)
        pen.fillStyle = fade
      }
      frame(item.radius)
      return pen.fill()
    case 'drawing':
      frame(item.radius)
      pen.clip()
      pen.scale(scale, scale)
      pen.globalAlpha = item.opacity
      for (const { d, fill, line, width = 1, round } of item.marks) {
        pen.beginPath()
        trace(d, pen)
        if (fill) { pen.fillStyle = fill; pen.fill() }
        if (!line) continue
        pen.strokeStyle = line
        pen.lineWidth = width
        pen.lineCap = round ? 'round' : 'butt'
        pen.lineJoin = round ? 'round' : 'miter'
        pen.stroke()
      }
      return
    case 'image': {
      const image = picture(item.src, item.ink), { crop } = item
      if (!image) return
      frame(item.radius)
      pen.clip()
      return pen.drawImage(image, crop.x, crop.y, crop.w, crop.h, x, y, w, h)
    }
    case 'code': // one path for all squares, so there are no hairlines between them
      pen.fillStyle = '#ffffff'
      frame(0)
      pen.fill()
      pen.fillStyle = item.color
      pen.beginPath()
      item.cells.forEach((row, r) => row.forEach((dark, c) => {
        if (dark) pen.rect(x + (c + 4) * item.step * scale, y + (r + 4) * item.step * scale, item.step * scale, item.step * scale)
      }))
      return pen.fill()
    case 'text': return write(item, pen, scale)
  }
}

export function trace(d: string, pen: Pick<Pen, 'moveTo' | 'lineTo' | 'bezierCurveTo' | 'closePath'>): void {
  for (const [letter, n] of stepsOf(d)) {
    if (letter === 'M') pen.moveTo(n[0]!, n[1]!)
    else if (letter === 'L') for (let i = 0; i < n.length; i += 2) pen.lineTo(n[i]!, n[i + 1]!)
    else if (letter === 'C') {
      for (let i = 0; i < n.length; i += 6) pen.bezierCurveTo(n[i]!, n[i + 1]!, n[i + 2]!, n[i + 3]!, n[i + 4]!, n[i + 5]!)
    } else {
      pen.closePath()
    }
  }
}

function write(item: TextItem, pen: Pen, scale: number): void {
  const size = (item.size * scale) / SET_AT
  takeFont(pen, fontAt(item.font, item.weight))
  pen.fillStyle = item.color
  for (const line of item.lines) {
    pen.save()
    pen.translate(line.x * scale, line.base * scale)
    pen.scale(size, size)
    pen.direction = line.dir
    if (item.spacing) letterByLetter(line.text, item.spacing, pen)
    else pen.fillText(line.text, 0, 0)
    pen.restore()
  }
}

/**
 * Only ever used for text without Arabic letters: layout() sees to that. A letter stands where the line would end without
 * it, so the pairs that a font sets closer together stay close, as in a browser.
 */
function letterByLetter(text: string, spacing: number, pen: Pen): void {
  const letters = [...text], widthOf = (words: string) => (pen as unknown as CanvasRenderingContext2D).measureText(words).width
  letters.forEach((letter, i) =>
    pen.fillText(letter, widthOf(letters.slice(0, i + 1).join('')) - widthOf(letter) + i * spacing * SET_AT, 0))
}
