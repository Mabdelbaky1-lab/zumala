// The contract. layout() makes a Page and the painters draw it. A Page holds finished lines and boxes, nothing open:
// if a painter ever needs an "if" about a person or a language, the mistake is in layout().
import type { Kind, Phrase, Shape } from './design.ts'
import type { Detail } from './person.ts'
import type { Dir } from './text.ts'

export type Box = { x: number; y: number; w: number; h: number }
export const meet = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
export type Line = { text: string; dir: Dir; x: number; base: number; w: number } // x: left edge, base: baseline

export type TextItem = {
  kind: 'text'; id: string; box: Box; lines: Line[]
  // full: the size when there is room enough. spacing: between letters, in em
  font: string; weight: number; size: number; full: number; lead: number; color: string; spacing: number
  // The colour that somebody picked, when it could not be read here and was changed a little
  wish?: string
  align: 'left' | 'center' | 'right'; link?: string
  fields: (Detail | Phrase)[]                      // the details in it, so that a click can lead back to the list
  fit: 'as designed' | 'smaller' | 'too long'      // the whole text is always there. It is never cut.
}
export type ShapeItem = { kind: 'shape'; id: string; box: Box; fill: string; to?: string; radius: number } // to: a second colour below

/** An outline in the units of the page. d has only M, L, C and Z, so every painter and every check can read it. */
export type Mark<Colour = string> = { d: string; fill?: Colour; line?: Colour; width?: number; round?: boolean }
/** The steps of an outline: a letter and its numbers. The only place that reads them. */
export const stepsOf = (d: string): [letter: string, numbers: number[]][] =>
  [...d.matchAll(/([MLCZ])([^MLCZ]*)/g)].map(([, letter, rest]) => [letter!, rest!.match(/-?[\d.]+(?:e-?\d+)?/g)?.map(Number) ?? []])
/** Never leaves its box. The marks are made when somebody looks at them: a check of 200 people draws nothing. */
export type DrawingItem = { kind: 'drawing'; id: string; box: Box; radius: number; opacity: number; readonly marks: Mark[] }

/**
 * ink: the picture in one colour, for a logo on a coloured ground. full: the whole picture, and crop: the part of it that is
 * seen, both in its own pixels.
 */
export type ImageItem = {
  kind: 'image'
  id: string
  box: Box
  src: string
  ink?: string
  full: { w: number; h: number }
  crop: Box
  radius: number
  alt: string
}
export type CodeItem = { kind: 'code'; id: string; box: Box; cells: boolean[][]; step: number; color: string } // step: one square
export type Item = TextItem | ShapeItem | DrawingItem | ImageItem | CodeItem

/** Back to front. Signatures and greetings are in px, cards, certificates and posters in mm. */
export type Page = { kind: Kind; unit: 'px' | 'mm'; w: number; h: number; bleed: number; items: Item[] }

/** Which of the three sizes of a greeting this is. Every drawing asks here, because each size leaves it another place. */
export const shapeOf = ({ w, h }: Pick<Page, 'w' | 'h'>): Shape => (h > w * 1.3 ? 'upright' : h > w ? 'chat' : 'square')

/** A part that covers the whole page is its ground. */
export const isGround = (page: Page, { x, y, w, h }: Box): boolean => x <= 0 && y <= 0 && x + w >= page.w && y + h >= page.h

/**
 * No letter gets smaller than this, in the units of the page: 4.5 points, because print shops promise nothing smaller, and 8
 * px. What does not fit even then leaves its place.
 */
export const SMALLEST: Record<Page['unit'], number> = { mm: 1.6, px: 8 }
/** mm. Finer squares of a QR code run together on paper, and some phones cannot read them any more. */
export const FINEST = 0.33
/** Words never come closer to the edge than this, whatever a person moves or enlarges. In the units of the page. */
export const SAFE: Record<Kind, number> = { signature: 0, greeting: 32, card: 3, certificate: 10, poster: 3 }
