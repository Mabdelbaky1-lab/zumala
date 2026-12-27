// The staff cards Weave, Axis and Letter, front and back, in mm. The page is the cut card (85.60 x 53.98, corners 3.18); everything at the
// edge runs 3 mm further.
// The back never names a person, so one back serves everyone and a print shop prints it once. card-formats.ts has the same cards in the
// other format, and backs with a QR code.
import type { Colour } from './colour.ts'
import type { Layer, Look } from './design.ts'
import { art, band, bySide, logo, mirrored, photo, shape, text, turn, type At } from './parts.ts'
import type { Lang } from './text.ts'
import type { Face } from './type.ts'

export const SHORT = 53.98
export const LONG = 85.6
export const end = { align: 'end' } as const
/** A name: rather a little smaller than broken, and one that takes two lines keeps clear of what stands above and below. */
export const mid = { stand: 'middle', oneLine: true } as const
const low = { stand: 'bottom', oneLine: true } as const
export const full = (w: number, h: number): At => [-3, -3, w + 6, h + 6]
/** The name of the office, small and in one place: the Arabic one, or the English one on an English card and where there is no other. */
export const office = (
  w: number, when: string, at: At, ar: number, en: number, ink: Colour, side: 'start' | 'end', face: Face = 'strong', more = {},
): Layer[] => [
  text('officeAr', `!en ${when} officeAr`, at, ['$officeAr'], face, ar, ink, { align: side, ...more }),
  text('officeEn', `both ${when} !officeAr`, at, ['$officeEn'], face, en, ink, { align: side === 'end' ? 'start' : 'end', ...more }),
  text('officeEn', `en ${when}`, turn(w, at), ['$officeEn'], face, en, ink, { align: side, ...more }),
]

// ---- 1, Weave: the name's band runs along the edge where the language begins. Upright, light.
const tall = mirrored(SHORT)
const weaveFront: Look = { id: 'weave', kind: 'card', part: 'front', w: SHORT, h: LONG, layers: [
  shape('ground', '', full(SHORT, LONG), 'cream'),
  // with a photo: a narrow band, and the photo fills everything beside it
  ...bySide(SHORT, 'photo', [52.4, -3, 4.6, 91.6], (w, at) => shape('edge', w, at, 'edge')),
  ...bySide(SHORT, 'photo', [40.5, -3, 13.48, 91.6], (w, at) => band(w, at, { turn: true, cap: true })),
  ...bySide(SHORT, 'photo', [-3, -3, 43.5, 46.4], (w, at) => photo(w, at)),
  // without a photo: the band is the picture
  ...bySide(SHORT, '!photo', [51.4, -3, 5.6, 91.6], (w, at) => shape('edge', w, at, 'edge')),
  ...bySide(SHORT, '!photo', [33, -3, 20.98, 91.6], (w, at) => band(w, at, { turn: true, cap: true })),
  // both languages: everything leans on the band
  text('nameAr', 'both photo', [3.5, 45.2, 34, 11], ['$nameAr'], 'name', 5.5, 'ink', mid),
  text('nameEn', 'both photo', [3.5, 56.4, 34, 7.6], ['$nameEn'], 'name', 4, 'ink', { ...end, ...mid }),
  text('titleAr', 'both photo', [3.5, 65, 34, 3.4], ['$titleAr'], 'text', 2.45, 'brandText'),
  text('titleEn', 'both photo', [3.5, 69.1, 34, 6.2], ['$titleEn'], 'text', 2.3, 'brandText', end),
  text('firstAr', 'both !photo', [3.5, 34.2, 26.5, 9], ['$firstAr'], 'big', 7, 'ink'),
  text('restAr', 'both !photo', [3.5, 43.8, 26.5, 10], ['$restAr'], 'name', 4.6, 'ink', mid),
  text('nameEn', 'both !photo', [3.5, 54.2, 26.5, 7.4], ['$nameEn'], 'name', 3.4, 'ink', { ...end, ...mid }),
  text('titleAr', 'both !photo', [3.5, 62.3, 26.5, 4.9], ['$titleAr'], 'text', 2.45, 'brandText'),
  text('titleEn', 'both !photo', [3.5, 67, 26.5, 6.2], ['$titleEn'], 'text', 2.3, 'brandText', end),
  // one language: the first name leads
  ...tall('first', 'photo', [3.5, 46.4, 34, 9.6], 'first', 'big', 7.8, 'ink'),
  ...tall('rest', 'photo', [3.5, 57, 34, 8.8], 'rest', 'name', 4.7, 'ink', mid),
  ...tall('title', 'photo', [3.5, 66.9, 34, 6.8], 'title', 'text', 2.7, 'brandText'),
  ...tall('first', '!photo', [3.5, 40.4, 26.5, 9], 'first', 'big', 7.4, 'ink'),
  ...tall('rest', '!photo', [3.5, 50.7, 26.5, 9.9], 'rest', 'name', 4.7, 'ink', mid),
  ...tall('title', '!photo', [3.5, 61, 26.5, 7.6], 'title', 'text', 2.7, 'brandText'),
  // the company and the staff number
  ...bySide(SHORT, 'logo', [4, 75.2, 15, 6.2], (w, at) => logo(w, at, 'end')),
  ...office(SHORT, '!logo photo', [4, 76.6, 23, 6], 2.1, 2, 'ink', 'end'),
  ...office(SHORT, '!logo !photo', [3.5, 4.6, 26.5, 7], 2.5, 2.4, 'ink', 'start'),
  text('number', '!en photo', [26, 76.6, 11.5, 4.4], ['$number'], 'strong', 2.9, 'soft', end),
  text('number', 'en photo', [SHORT - 37.5, 76.6, 11.5, 4.4], ['$number'], 'strong', 2.9, 'soft'),
  text('number', '!en !photo', [18.5, 76.6, 11.5, 4.4], ['$number'], 'strong', 2.9, 'soft', end),
  text('number', 'en !photo', [SHORT - 30, 76.6, 11.5, 4.4], ['$number'], 'strong', 2.9, 'soft'),
] }

/**
 * "Found this card?" on any ground: the question, the request, the office, its address and telephone. Nobody can return a card
 * to an office without a name.
 */
export const found = (
  shown: string, at: At, lang: Lang, ink: 'ink' | 'onBrand', soft: 'soft' | 'softBrand', k = 1, more = {},
): Layer[] => {
  const L = lang === 'ar' ? 'Ar' : 'En', [x, y, w] = at, when = `${shown} office${L}`
  return [
    text('found' + L, when, [x, y, w, 4.4 * k], [`$found${L}`], 'name', 3.4 * k, ink, more),
    text('please' + L, when, [x, y + 5.2 * k, w, 3.2 * k], [`$please${L}`], 'text', 2.2 * k, soft, more),
    text('office' + L, when, [x, y + 8.8 * k, w, 3.2 * k], [`$office${L}`], 'strong', 2.2 * k, ink, more),
    text('address' + L, when, [x, y + 12.4 * k, w, 3.2 * k], [`$address${L}`], 'text', 2.2 * k, soft, more),
    // A number starts at the left, so in the Arabic block it is told to go right
    text('officePhone', when, [x, y + 16 * k, w, 3.2 * k], ['$officePhone'], 'text', 2.2 * k, soft,
      lang === 'ar' ? { ...end, ...more } : more),
  ]
}

/** Drawn from the name of the office, and from the word for colleagues before it has one. */
export const colleagues = (id: string, draw: 'band' | 'lines', when: string, at: At, more = {}): Layer =>
  art(id, draw, `${when} !officeAr !officeEn`, at, 'زملاء', more)
export const ofOffice = (id: string, draw: 'band' | 'lines', at: At, more = {}, when = ''): Layer[] => [
  art(id, draw, `${when} officeAr`.trim(), at, '$officeAr', more),
  art(id, draw, `${when} !officeAr officeEn`.trim(), at, '$officeEn', more),
  colleagues(id, draw, when, at, more),
]
const weaveBack: Look = { id: 'weave', kind: 'card', part: 'back', w: SHORT, h: LONG, layers: [
  shape('ground', '', full(SHORT, LONG), 'cream'),
  // A little of each one lies under the next, so the light ground never shines through where they meet
  ...[-3, 8.3, 19.6].flatMap(y => ofOffice('cloth', 'band', [-3, y, SHORT + 6, 11.6], { cap: true })),
  ...found('both', [4.5, 36, 44.98, 0], 'ar', 'ink', 'soft'),
  shape('rule', 'both officeAr', [4.5, 58.2, 44.98, 0.2], 'line'),
  ...found('both', [4.5, 61.6, 44.98, 0], 'en', 'ink', 'soft', 0.94),
  ...found('ar', [4.5, 45, 44.98, 0], 'ar', 'ink', 'soft', 1.24), ...found('en', [4.5, 45, 44.98, 0], 'en', 'ink', 'soft', 1.18),
] }

// ---- 2, Axis: every line begins at one vertical axis and runs away from it. Wide, white, calm lines behind.
const AX = LONG / 2, wide = mirrored(LONG)
const axisFront: Look = { id: 'axis', kind: 'card', part: 'front', w: LONG, h: SHORT, layers: [
  shape('ground', '', full(LONG, SHORT), 'paper'), ...band('', full(LONG, SHORT), { colors: ['tint'] }, 'lines'),
  // both languages: photo or band hangs in the middle, Arabic runs to the left, English to the right
  photo('both photo', [AX - 13, -3, 26, 35]),
  shape('edge', 'both !photo', [AX - 5.4, -3, 10.8, 4], 'edge'),
  ...band('both !photo', [AX - 5.4, -3, 10.8, 35], { turn: true, cap: true }),
  shape('axis', 'both', [AX - 0.15, 35.2, 0.3, 21.8], 'brand'),
  text('nameAr', 'both', [4, 32.8, AX - 5.9, 8.4], ['$nameAr'], 'name', 4.8, 'ink', low),
  text('nameEn', 'both', [AX + 1.9, 32.8, AX - 5.9, 8.4], ['$nameEn'], 'name', 4.5, 'ink', low),
  text('titleAr', 'both', [4, 43, AX - 5.9, 6.4], ['$titleAr'], 'text', 2.35, 'brandText'),
  text('titleEn', 'both', [AX + 1.9, 43, AX - 5.9, 6.4], ['$titleEn'], 'text', 2.35, 'brandText'),
  logo('both logo', [4.5, 4.5, 20, 9], 'end'),
  text('officeEn', 'both !logo', [4.5, 4.4, 22, 7], ['$officeEn'], 'strong', 2.3, 'ink'),
  text('officeAr', 'both !logo', [LONG - 26.5, 4.4, 22, 7], ['$officeAr'], 'strong', 2.3, 'ink'),
  // one language: the axis moves to the side where it begins
  ...bySide(LONG, '!both photo', [54.4, -3, 34.2, 59.98], (w, at) => photo(w, at)),
  ...bySide(LONG, '!both !photo', [70.3, -3, 10.8, 4], (w, at) => shape('edge', w, at, 'edge')),
  ...bySide(LONG, '!both !photo', [70.3, -3, 10.8, 43], (w, at) => band(w, at, { turn: true, cap: true })),
  ...wide('first', 'photo', [4.5, 20.8, 45.6, 10], 'first', 'big', 8, 'ink'),
  ...wide('rest', 'photo', [4.5, 32.2, 45.6, 6.4], 'rest', 'name', 5, 'ink'),
  ...wide('title', 'photo', [4.5, 40.4, 45.6, 5.6], 'title', 'text', 2.7, 'brandText'),
  ...wide('first', '!photo', [4.5, 20.8, 61.6, 10], 'first', 'big', 8, 'ink'),
  ...wide('rest', '!photo', [4.5, 32.2, 61.6, 6.4], 'rest', 'name', 5, 'ink'),
  ...wide('title', '!photo', [4.5, 40.4, 61.6, 5.6], 'title', 'text', 2.7, 'brandText'),
  ...bySide(LONG, '!both logo', [4.5, 4.5, 20, 9], (w, at) => logo(w, at, 'end')),
  text('officeAr', 'ar !logo', [4.5, 4.6, 40, 4], ['$officeAr'], 'strong', 2.6, 'ink', end),
  text('officeEn', 'en !logo', [LONG - 44.5, 4.6, 40, 4], ['$officeEn'], 'strong', 2.5, 'ink', end),
  text('number', 'both', [4.5, 46.4, 12, 4], ['$number'], 'strong', 2.9, 'soft'),
  text('number', 'ar', [4.5, 46.4, 16, 4], ['$number'], 'strong', 2.9, 'soft'),
  text('number', 'en', [LONG - 20.5, 46.4, 16, 4], ['$number'], 'strong', 2.9, 'soft', end),
] }
const axisBack: Look = { id: 'axis', kind: 'card', part: 'back', w: LONG, h: SHORT, layers: [
  shape('ground', '', full(LONG, SHORT), 'brand'), ...ofOffice('lines', 'lines', full(LONG, SHORT), { colors: ['brandLine'] }),
  logo('logo', [AX - 16, 6.4, 32, 13], 'center', 'onBrand'),
  text('nameplate', '!en !logo', [6, 7, LONG - 12, 10], ['$officeAr'], 'big', 5.6, 'onBrand', { align: 'center', stand: 'middle' }),
  text('nameplate', 'en !logo', [6, 7, LONG - 12, 10], ['$officeEn'], 'big', 5.4, 'onBrand', { align: 'center', stand: 'middle' }),
  shape('axis', 'both officeAr', [AX - 0.15, 27, 0.3, 19.6], 'onBrand'),
  ...found('both', [4.5, 26, AX - 6.4, 0], 'ar', 'onBrand', 'softBrand'),
  ...found('both', [AX + 1.9, 26, AX - 6.4, 0], 'en', 'onBrand', 'softBrand'),
  ...found('ar', [4.5, 26, LONG - 9, 0], 'ar', 'onBrand', 'softBrand', 1.1, { align: 'center' }),
  ...found('en', [4.5, 26, LONG - 9, 0], 'en', 'onBrand', 'softBrand', 1.1, { align: 'center' }),
] }

// ---- 3, Letter: the company colour from edge to edge and the first letter of the name as large as the card. Upright,
// bold.
const letterFront: Look = { id: 'letter', kind: 'card', part: 'front', w: SHORT, h: LONG, layers: [
  shape('ground', '', full(SHORT, LONG), 'brand'),
  photo('photo', [-3, -3, 59.98, 52.6]),
  text('initialAr', '!en !photo', [3.4, 3, SHORT - 6.8, 44], ['$initialAr'], 'poster', 38.6, 'onBrand',
    { align: 'center', stand: 'middle' }),
  text('initialEn', 'en !photo', [3.4, 3, SHORT - 6.8, 44], ['$initialEn'], 'poster', 44, 'onBrand',
    { align: 'center', stand: 'middle' }),
  text('nameAr', 'both', [4.5, 51, 44.98, 9.6], ['$nameAr'], 'name', 6, 'onBrand', mid),
  text('nameEn', 'both', [4.5, 60.8, 44.98, 7.6], ['$nameEn'], 'name', 4.6, 'onBrand', mid),
  text('titleAr', 'both', [SHORT / 2 + 0.7, 69.2, 21.8, 6.6], ['$titleAr'], 'text', 2.35, 'softBrand'),
  text('titleEn', 'both', [4.5, 69.2, 21.8, 6.6], ['$titleEn'], 'text', 2.25, 'softBrand'),
  ...tall('first', '', [4.5, 50.2, 44.98, 10], 'first', 'big', 8.4, 'onBrand'),
  ...tall('rest', '', [4.5, 61.6, 44.98, 9], 'rest', 'name', 5.2, 'onBrand', mid),
  ...tall('title', '', [4.5, 71.3, 44.98, 4], 'title', 'text', 2.7, 'softBrand'),
  ...bySide(SHORT, 'logo', [4.5, 77.4, 14, 5], (w, at) => logo(w, at, 'end', 'onBrand')),
  ...office(SHORT, '!logo', [4.5, 78, 32, 4], 2.1, 2, 'onBrand', 'end'),
  text('number', '!en', [SHORT - 16.5, 77.8, 12, 4.4], ['$number'], 'strong', 2.9, 'onBrand', end),
  text('number', 'en', [4.5, 77.8, 12, 4.4], ['$number'], 'strong', 2.9, 'onBrand'),
] }
export const big = { align: 'center', stand: 'middle', min: 0.4 } as const
const letterBack: Look = { id: 'letter', kind: 'card', part: 'back', w: SHORT, h: LONG, layers: [
  shape('ground', '', full(SHORT, LONG), 'paper'),
  ...found('both', [4.5, 6.6, 44.98, 0], 'ar', 'ink', 'soft'), ...found('both', [4.5, 30, 44.98, 0], 'en', 'ink', 'soft', 0.94),
  ...found('ar', [4.5, 7.6, 44.98, 0], 'ar', 'ink', 'soft', 1.24), ...found('en', [4.5, 7.6, 44.98, 0], 'en', 'ink', 'soft', 1.18),
  // below: the logo in its own colours, or the first letter of the company
  logo('logo', [9, 57, SHORT - 18, 21], 'center'), colleagues('cloth', 'band', '!logo', [-3, 57, SHORT + 6, 21], { cap: true }),
  text('markAr', 'both !logo', [4.5, 51.5, 44.98, 28.6], ['$markAr'], 'poster', 42, 'brandText', big),
  text('markAr', 'ar !logo', [4.5, 38, 44.98, 42], ['$markAr'], 'poster', 42, 'brandText', big),
  text('markEn', 'en !logo', [4.5, 38, 44.98, 42], ['$markEn'], 'poster', 54, 'brandText', big),
] }

export const CARDS = {
  weave: { front: weaveFront, back: weaveBack },
  axis: { front: axisFront, back: axisBack },
  letter: { front: letterFront, back: letterBack },
}
