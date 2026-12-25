// The woven name on its own: the ribbon above the pieces, the band of any name that somebody types, and the sign of every letter.
// They are pages like all others, so draw() puts them on the screen and pngOf() into a file.
import { threads, type Palette } from './colour.ts'
import type { Box, Item, Mark, Page } from './page.ts'
import type { Person } from './person.ts'
import { bare } from './text.ts'
import { letterSign, weave } from './weave.ts'

const pageOf = (w: number, h: number, ...items: Item[]): Page => ({ kind: 'poster', unit: 'px', w, h, bleed: 0, items })
const woven = (box: Box, marks: Mark[]): Item => ({ kind: 'drawing', id: 'band', box, radius: 0, opacity: 1, marks })
const bandIn = (box: Box, name: string, colours: Palette): Item => woven(box, weave(bare(name), box, threads(colours)))

/** Any name, again and again over the whole width. One in English letters is woven by its sound. */
export const wovenName = (typed: string, w: number, h: number, colours: Palette): Page =>
  pageOf(w, h, bandIn({ x: 0, y: 0, w, h }, typed, colours))

/** The band of a person. The Arabic name comes first, as on every piece: one person, one band. */
export const ribbon = ({ nameAr, nameEn }: Pick<Person, 'nameAr' | 'nameEn'>, w: number, h: number, colours: Palette): Page =>
  wovenName(nameAr || nameEn || '', w, h, colours)

/** In the order of the alphabet, and then the relatives of ي and ه, which have signs of their own. */
const ALPHABET = [...'ابتثجحخدذرزسشصضطظعغفقكلمنهويىة'], SQUARE = { x: 0, y: 0, w: 68, h: 68 }
export const letterSigns = (colours: Palette): { letter: string; page: Page }[] =>
  ALPHABET.map(letter => ({ letter, page: pageOf(SQUARE.w, SQUARE.h, woven(SQUARE, letterSign(letter, SQUARE, threads(colours)))) }))

const SAVED = { x: 0, y: 0, w: 2400, h: 300 }, MARGIN = 42 // so every thread is 8 pixels high
/** "Save this band", for a door sign, a slide or a profile page. The light margin keeps it apart from whatever colour it is put on. */
export const bandToSave = (typed: string, colours: Palette): Page =>
  pageOf(
    SAVED.w,
    SAVED.h,
    { kind: 'shape', id: 'ground', box: SAVED, fill: colours.cream, radius: 0 },
    bandIn({ ...SAVED, y: MARGIN, h: SAVED.h - 2 * MARGIN }, typed, colours))
