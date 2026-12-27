// What a look is: an ordered list of layers, back to front. Plain data.
// dress() puts the choices of an office into it, and layout() then makes one page for each person.
import { changed, type Changes } from './change.ts'
import { palette, type Colour, type Palette } from './colour.ts'
import type { Occasion } from './occasions.ts'
import type { Box, Mark } from './page.ts'
import { CODES, FIELDS, type Detail, type Field, type Person, type Version } from './person.ts'
import { tone } from './picture.ts'
import { daylight } from './scene.ts'
import { cleanLines, type Both } from './text.ts'
import type { Face } from './type.ts'
import type { Sides } from './weave.ts'
import { CLOTH, DAYS, FOUND, greetingWords } from './words.ts'

export type Kind = 'signature' | 'card' | 'greeting' | 'certificate' | 'poster'
/** The three sizes of a greeting: for everywhere, for a conversation, for Status. */
export type Shape = 'square' | 'chat' | 'upright'
export type Part = 'front' | 'back' | Shape // a card has two sides
export type Format = 'upright' | 'wide'     // how a card is held
export type Letters = 'hand' | 'kufi'       // of the large words. Left out: the usual ones.
export type QrCode = 'web' | 'contact'      // what the QR code on the back of a card holds

/** Words that are the same for everyone: a greeting, the back of a card, the text of a certificate and who signs it. */
export const PHRASES = ['greeting', 'wish', 'found', 'please', 'heading', 'before', 'after', 'signer', 'signerTitle'] as const
export type Phrase = `${typeof PHRASES[number]}${'Ar' | 'En'}`
export type Phrases = Partial<Record<Phrase, string>>

/** Fixed words, details of the person and phrases. Never one string: braces that somebody typed cannot turn into a detail. */
export type Words = (string | { field: Detail | Phrase })[]

/** Drawings that are made from a name, a day or a colour. draw.ts knows them all. */
export type Drawing = 'band' | 'cloth' | 'scene' | 'picture' | 'sign' | 'strip' | 'lines'

export type Layer = {
  id: string         // layers with one id are one part for the person who changes it: the photo is the photo in every language
  box: Box
  // When it is shown. All words must hold: 'both', 'ar', 'en' (the languages of the page), 'photo', 'logo', 'mobile' … (there
  // is one), '!photo' (there is none)
  when?: string
  hidden?: boolean   // switched off until somebody wants it. A photo or a logo that is switched off counts as none.
  stack?: string     // lines of one stack close up when one of them is missing
} & (
  | { kind: 'text'; words: Words; face: Face; size: number; color: Colour
      align?: 'start' | 'center' | 'end'     // start: where the language of this text begins
      stand?: 'top' | 'middle' | 'bottom'    // top: the first line stands on one height in both languages
      min?: number                           // the smallest size that still looks right, as a share of the size
      // Made for one line: rather a little smaller than broken. A number: down to this share of the size
      oneLine?: boolean | number
      grows?: boolean                        // takes only the height that it needs, and its stack closes up below it. Stands at the top.
      sky?: 'scene' | 'picture'              // stands in the free part of this drawing, which is another one every day
      link?: Detail                          // carries the address of this detail
      spacing?: number }                     // between letters, in em. Arabic letters are joined, so they never get any.
  // to: fades into this colour. stretch: grows with what stands on it, in a signature
  | { kind: 'shape'; fill: Colour; to?: Colour; radius?: number; stretch?: boolean; rim?: Rim }
  | { kind: 'picture'; from: 'photo' | 'logo'; radius?: number; stretch?: boolean; rim?: Rim
      whole?: 'start' | 'center' | 'end'     // never cropped: the frame shrinks to it, at this side
      ink?: Colour                           // in one colour, for example on the colour of the company
      picked?: Colour }                      // the colour that somebody chose for it. It counts on a white plate too.
  | { kind: 'drawing'; draw: Drawing; of?: Words; colors?: Colour[]; turn?: boolean; sides?: Sides; cap?: boolean; radius?: number }
  // A drawing of its own, in its own units
  | { kind: 'outline'; view: { w: number; h: number }; marks: Mark<Colour>[]; opacity?: number; radius?: number }
  | { kind: 'code'; holds: 'contact' | Words; color: Colour; rim?: Rim } // a QR code
)
/** An area behind a part that reaches out of it by so much on every side. It follows when somebody moves or enlarges the part. */
export type Rim = { by: number; fill: Colour }

/** Sizes are px for signatures and greetings and mm for cards, certificates and posters. */
export type Look = {
  id: string
  kind: Kind
  part?: Part
  w: number
  h: number
  layers: Layer[]
  stacks?: Record<string, 'top' | 'middle' | 'bottom'> // where a stack stays when it gets shorter. Left out: at the top.
  dayColours?: boolean                                 // a greeting that starts in the colours of the day
}
export const formatOf = ({ w, h }: Pick<Look, 'w' | 'h'>): Format => (w > h ? 'wide' : 'upright')
/**
 * A look as the screens offer it: a name and its pages, for example the front and the back of a card. A card also has the pages of the
 * other format. withCode: the same pages, when the back of pages has no place for a code.
 */
export type Offered = { id: string; name: Both; pages: Look[]; withCode?: Look[] } & Partial<Record<Format, Look[]>>

/** What an office chooses for one page of a look. The same for everyone in the list. */
export type Choices = {
  colour: string            // of the company
  second?: string           // another strong colour of the company, for example from its logo
  version?: Version         // the languages
  changes?: Changes         // what was changed by hand, one entry for each part
  day?: Occasion            // greetings only
  dayColours?: boolean      // the colours of the day instead of the colour of the company. Left out: as the look starts.
  usual?: Phrases           // the usual words of a certificate, which need facts: certificateWords()
  texts?: Phrases           // own words instead of the usual ones
  letters?: Letters         // of the greeting, or of the title of a certificate
  code?: QrCode             // cards only
  hideMobile?: boolean      // the contact in this code has no mobile number
  only?: string[]           // the ids of those who get this page. Left out: everybody.
  plate?: boolean           // a logo keeps its own colours, on a white plate, where the look would show it in one colour
}

/** A look with the choices in it: everything that layout() needs to know besides the person. */
export type Design = Look & {
  version: Version
  colours: Palette
  texts: Phrases
  day?: Occasion
  letters?: Letters
  code?: QrCode
  hideMobile?: true
  plate: boolean
  only?: string[]
  byHand?: boolean
}

export function dress(
  look: Look,
  {
    colour, second, version = 'both', changes = {}, day = 'fitr', dayColours = look.dayColours, usual = {}, texts = {},
    letters, code, hideMobile, plate = false, only,
  }: Choices,
): Design {
  const greeting = look.kind === 'greeting'
  const colours = greeting && dayColours ? palette(DAYS[day].colour, DAYS[day].spark) : palette(colour, second)
  const start = greeting ? greetingWords(day) : look.kind === 'card' ? FOUND : look.kind === 'poster' ? CLOTH : usual
  const own = Object.fromEntries(Object.entries(texts).map(([phrase, text]) => [phrase, cleanLines(text ?? '')]))
  const sky = look.layers.some(layer => layer.kind === 'drawing' && layer.draw === 'picture') ? tone : daylight
  const made = changed(look, changes)
  return {
    ...made,
    layers: made.layers.filter(({ when }) => canStandWith(when, code)),
    version, letters, plate,
    ...(code && { code }),
    ...(code === 'contact' && hideMobile && { hideMobile }),
    ...(only && { only }),
    texts: { ...start, ...own },
    ...(greeting ? { day, colours: sky(day, colours) } : { colours }),
  }
}

/** The design for one person: the name of somebody who wants it so gets smaller letters on the card instead of a second line. */
export function forPerson(design: Design, person: Person): Design {
  if (!person.smaller || design.kind !== 'card') return design
  const names = design.layers.filter(({ id }) => /^(name|first|rest)(Ar|En)$/.test(id))
  return { ...design, ...changed(design, Object.fromEntries(names.map(({ id }) => [id, { oneLine: true }]))) }
}

/** A layer for a code that the office has not chosen is no part of the design, so nobody finds it in a tick or in what a card prints. */
function canStandWith(when = '', code?: QrCode): boolean {
  const given = code ? ['code', code === 'web' ? 'codeWeb' : 'codeContact'] : []
  return when.split(' ').every(word => !(CODES as readonly string[]).includes(word) || given.includes(word))
}

const LANGUAGES = ['both', 'ar', 'en']
/** Do all words of a when hold on a page in these languages? has: is this detail there? Left out: only the languages are asked. */
export const holds = (when: string | undefined, version: Version, has?: (detail: string) => boolean): boolean =>
  (when ?? '').split(' ').every(word => {
    const not = word.startsWith('!'), name = not ? word.slice(1) : word
    return !name || (LANGUAGES.includes(name) ? (name === version) !== not : !has || has(name) !== not)
  })

const IN_CONTACT: Detail[] = ['nameAr', 'nameEn', 'titleAr', 'titleEn', 'officeAr', 'officeEn', 'mobile', 'phone', 'email', 'web']
/** What a layer prints. The band of a name does not count: it takes the name that is there. */
function printedBy(layer: Layer, { hideMobile }: Design): string[] {
  const inWords = (words: Words) => words.flatMap(word => (typeof word === 'string' ? [] : word.field))
  const printed: string[] = layer.kind === 'text' ? inWords(layer.words)
    : layer.kind === 'picture' ? [layer.from]
    : layer.kind !== 'code' ? []
    : layer.holds === 'contact' ? IN_CONTACT.filter(detail => !(hideMobile && detail === 'mobile'))
    : inWords(layer.holds)
  return printed.map(detail => detail.replace(/^(first|rest|initial)(?=(Ar|En)$)/, 'name')) // parts of the name
}

/** Everything about people and office that these designs print. */
export const printedIn = (designs: Design[]): Set<string> =>
  new Set(designs.flatMap(design => design.layers
    .filter(layer => !layer.hidden && holds(layer.when, design.version))
    .flatMap(layer => printedBy(layer, design))))

/** The details of a person that these designs print. Only they need a column on the screen, and only they are checked. */
export function fieldsIn(designs: Design[]): Field[] {
  const used = printedIn(designs)
  return FIELDS.filter(field => used.has(field))
}
