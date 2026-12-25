// Short names for writing a look. They only make plain layer data; nothing here is measured or drawn.
import type { Colour } from './colour.ts'
import type { Drawing, Layer, Phrase, Words } from './design.ts'
import type { Box } from './page.ts'
import type { Detail } from './person.ts'
import type { Face } from './type.ts'

export type At = [x: number, y: number, w: number, h: number]
export const box = ([x, y, w, h]: At): Box => ({ x, y, w, h })
/** '$nameAr' is a detail or a phrase, everything else is text. Only for looks, never for something a person typed. */
export const say = (...parts: string[]): Words =>
  parts.map(part => (part.startsWith('$') ? { field: part.slice(1) as Detail | Phrase } : part))

type Of<K extends Layer['kind']> = Extract<Layer, { kind: K }>
type More<K extends Layer['kind']> = Partial<Omit<Of<K>, 'kind' | 'id' | 'box' | 'when'>>

export const text = (
  id: string, when: string, at: At, words: string[], face: Face, size: number, color: Colour, more: More<'text'> = {},
): Of<'text'> => ({ id, when, kind: 'text', box: box(at), words: say(...words), face, size, color, ...more })
export const shape = (id: string, when: string, at: At, fill: Colour, more: More<'shape'> = {}): Of<'shape'> => ({
  id, when,
  kind: 'shape',
  box: box(at),
  fill,
  ...more,
})
export const photo = (when: string, at: At, more: More<'picture'> = {}): Of<'picture'> => ({
  id: 'photo',
  when,
  kind: 'picture',
  from: 'photo',
  box: box(at),
  ...more,
})
export const logo = (when: string, at: At, whole: 'start' | 'center' | 'end', ink?: Colour): Of<'picture'> =>
  ({ id: 'logo', when, kind: 'picture', from: 'logo', whole, box: box(at), ...(ink && { ink }) })
export const art = (id: string, draw: Drawing, when: string, at: At, of = '', more: More<'drawing'> = {}): Of<'drawing'> =>
  ({ id, when, kind: 'drawing', draw, box: box(at), ...(of && { of: say(of) }), ...more })

/**
 * The band of a name. It follows the Arabic name if there is one, so a person has one band everywhere, in every language. The
 * quiet lines behind a card are another part, with their own name.
 */
export const band = (when: string, at: At, more: More<'drawing'> = {}, draw: 'band' | 'cloth' | 'lines' = 'band'): Layer[] =>
  (['nameAr', 'nameEn'] as const).map(name =>
    art(draw === 'lines' ? 'lines' : 'band', draw, `${when} ${name === 'nameAr' ? 'nameAr' : '!nameAr'}`, at, '$' + name, more))

/** For one language: the same line twice, Arabic as given and English on the mirrored side. */
export const mirrored = (width: number) =>
  (id: string, when: string, at: At, detail: string, face: Face, size: number, color: Colour, more: More<'text'> = {}): Layer[] => [
    text(id + 'Ar', `ar ${when}`, at, [`$${detail}Ar`], face, size, color, more),
    text(id + 'En', `en ${when}`, turn(width, at), [`$${detail}En`], face, size, color, more),
  ]
/** Anything that stands at the right in Arabic (and with both languages) and at the left in English. */
export const bySide = (width: number, when: string, at: At, make: (when: string, at: At) => Layer | Layer[]): Layer[] =>
  [make(`!en ${when}`, at), make(`en ${when}`, turn(width, at))].flat()
export const turn = (width: number, [x, y, w, h]: At): At => [width - x - w, y, w, h]
