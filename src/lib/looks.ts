// All looks in the order in which the screens offer them. The first one of each kind is there at the start.
import { CARDS } from './cards.ts'
import { CERTIFICATES } from './certificates.ts'
import type { Format, Kind, Look, Offered } from './design.ts'
import { GREETINGS } from './greetings.ts'
import { SIGNATURES } from './signatures.ts'
import { FOUR_STYLES, STYLE_CERTIFICATES, STYLE_SIGNATURES, type Style } from './styles.ts'
import type { Both } from './text.ts'

const offer = (looks: Record<string, Look | Record<string, Look>>, names: Record<string, Both>): Offered[] =>
  Object.entries(looks).map(([id, look]) => ({
    id,
    name: names[id]!,
    pages: 'layers' in look ? [look as Look] : Object.values(look as Record<string, Look>),
  }))

const WEAVE = { ar: 'الحياكة', en: 'Weave' }, AXIS = { ar: 'المحور', en: 'Axis' }, LETTER = { ar: 'الحرف', en: 'Letter' }

const STYLES: Record<Style, Both> = {
  awning: { ar: 'مظلة', en: 'Awning' }, lines: { ar: 'خطوط', en: 'Lines' }, band: { ar: 'شريط', en: 'Band' }, quiet: { ar: 'هادئ', en: 'Quiet' },
}

export const LOOKS: Record<Exclude<Kind, 'poster'>, Offered[]> = {
  signature: offer({ ...SIGNATURES, ...STYLE_SIGNATURES }, { weave: WEAVE, axis: AXIS, letter: LETTER, ...STYLES }),
  card: [
    ...offer(CARDS, { weave: WEAVE, axis: AXIS, letter: LETTER }),
    ...Object.entries(FOUR_STYLES).map(([id, { upright, wide }]) => ({
      id, name: STYLES[id as Style], pages: Object.values(upright), wide: Object.values(wide),
    })),
  ],
  greeting: offer(GREETINGS, {
    cloth: { ar: 'النسيج', en: 'Cloth' },
    picture: { ar: 'الرسمة', en: 'Drawing' },
    scene: { ar: 'المشهد', en: 'Scene' },
    words: { ar: 'الكلمات', en: 'Words' },
  }),
  certificate: offer({ ...CERTIFICATES, ...STYLE_CERTIFICATES }, { weave: WEAVE, axis: AXIS, ...STYLES }),
}

/**
 * A look by its name, for example from a saved project. A name that nobody knows any more gives the first look. format: with the pages of
 * this format. Left out, or when there are none: those for which the look was drawn.
 */
export function lookOf(kind: keyof typeof LOOKS, id: string, format?: Format): Offered {
  const look = LOOKS[kind].find(look => look.id === id) ?? LOOKS[kind][0]!, pages = format && look[format]
  return pages ? { ...look, pages } : look
}
