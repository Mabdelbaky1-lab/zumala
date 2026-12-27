// All looks in the order in which the screens offer them. The first one of each kind is there at the start.
import { CARDS } from './cards.ts'
import { CERTIFICATES } from './certificates.ts'
import { BACKS_WITH_CODE, OTHER_FORMAT } from './card-formats.ts'
import { formatOf, type Format, type Kind, type Look, type Offered, type QrCode } from './design.ts'
import { GREETINGS } from './greetings.ts'
import { SIGNATURES } from './signatures.ts'
import type { Both } from './text.ts'

const offer = (looks: Record<string, Look | Record<string, Look>>, names: Record<string, Both>): Offered[] =>
  Object.entries(looks).map(([id, look]) => ({
    id,
    name: names[id]!,
    pages: 'layers' in look ? [look as Look] : Object.values(look as Record<string, Look>),
  }))

/** The looks of 1.0 were drawn for one format, and without a code. */
function withFormats(look: Offered): Offered {
  const id = look.id as keyof typeof OTHER_FORMAT, other = Object.values(OTHER_FORMAT[id])
  return { ...look, withCode: [look.pages[0]!, BACKS_WITH_CODE[id]], [formatOf(other[0]!)]: other }
}

const WEAVE = { ar: 'الحياكة', en: 'Weave' }, AXIS = { ar: 'المحور', en: 'Axis' }, LETTER = { ar: 'الحرف', en: 'Letter' }

export const LOOKS: Record<Exclude<Kind, 'poster'>, Offered[]> = {
  signature: offer(SIGNATURES, { weave: WEAVE, axis: AXIS, letter: LETTER }),
  card: offer(CARDS, { weave: WEAVE, axis: AXIS, letter: LETTER }).map(withFormats),
  greeting: offer(GREETINGS, {
    cloth: { ar: 'النسيج', en: 'Cloth' },
    picture: { ar: 'الرسمة', en: 'Drawing' },
    scene: { ar: 'المشهد', en: 'Scene' },
    words: { ar: 'الكلمات', en: 'Words' },
  }),
  certificate: offer(CERTIFICATES, { weave: WEAVE, axis: AXIS }),
}

/**
 * A look by its name, for example from a saved project. A name that nobody knows any more gives the first look. format: with the pages of
 * this format. Left out, or when there are none: those for which the look was drawn. code: with a place for it on the back.
 */
export function lookOf(kind: keyof typeof LOOKS, id: string, format?: Format, code?: QrCode): Offered {
  const look = LOOKS[kind].find(look => look.id === id) ?? LOOKS[kind][0]!
  const pages = (format && look[format]) ?? (code && look.withCode)
  return pages ? { ...look, pages } : look
}
