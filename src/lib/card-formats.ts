// The three cards of cards.ts once more in the other format: Weave and Letter lying down, Axis standing up. And a place for a QR code on
// the back of each of them, in both formats.
// A layer with `code` in its `when` stands there with a code, one with `!code` without. codeWeb and codeContact: what the code holds.
import { big, CARDS, colleagues, end, found, full, LONG, mid, office, ofOffice, SHORT } from './cards.ts'
import type { Colour } from './colour.ts'
import type { Layer, Look } from './design.ts'
import { band, box, bySide, logo, mirrored, photo, say, shape, text, turn, type At } from './parts.ts'

const tall = mirrored(SHORT), wide = mirrored(LONG), centre = { align: 'center' } as const

/**
 * mm. Together with four empty squares on every side this is room for 69 squares of a third of a millimetre: the contact of somebody with
 * a very long name. A phone reads black on white best, so on a coloured ground the code gets a plate.
 */
const CODE = 26.1
const code = (x: number, y: number, plate = false): Layer[] => {
  const place = { id: 'code', kind: 'code', box: box([x, y, CODE, CODE]), color: '#000000' } as const
  return [
    ...(plate ? [shape('codePlate', 'code', [x - 1, y - 1, CODE + 2, CODE + 2], 'paper', { radius: 1.6 })] : []),
    { ...place, when: 'codeWeb', holds: say('https://', '$web') },
    { ...place, when: 'codeContact', holds: 'contact' },
  ]
}

/** The staff number at the edge where the language begins. Digits run from the left, so on an Arabic card it is told to end there. */
const number = (w: number, when: string, at: At, ink: Colour): Layer[] => [
  text('number', `!en ${when}`, at, ['$number'], 'strong', 2.9, ink, end),
  text('number', `en ${when}`, turn(w, at), ['$number'], 'strong', 2.9, ink),
]

// ---- Weave, lying down: the band stands where the language begins, and the photo fills the other side
const weaveFront: Look = { id: 'weave', kind: 'card', part: 'front', w: LONG, h: SHORT, layers: [
  shape('ground', '', full(LONG, SHORT), 'cream'),
  // with a photo
  ...bySide(LONG, 'photo', [84, -3, 4.6, 59.98], (w, at) => shape('edge', w, at, 'edge')),
  ...bySide(LONG, 'photo', [72.12, -3, 13.48, 59.98], (w, at) => band(w, at, { turn: true, cap: true })),
  ...bySide(LONG, 'photo', [-3, -3, 35, 59.98], (w, at) => photo(w, at)),
  text('nameAr', 'both photo', [35, 6.4, 34, 11], ['$nameAr'], 'name', 5.5, 'ink', mid),
  text('nameEn', 'both photo', [35, 17.2, 34, 7.6], ['$nameEn'], 'name', 4, 'ink', { ...end, ...mid }),
  text('titleAr', 'both photo', [35, 25.6, 34, 3.4], ['$titleAr'], 'text', 2.45, 'brandText'),
  text('titleEn', 'both photo', [35, 29.7, 34, 6.2], ['$titleEn'], 'text', 2.3, 'brandText', end),
  ...wide('first', 'photo', [35, 9, 34, 9.6], 'first', 'big', 7.8, 'ink'),
  ...wide('rest', 'photo', [35, 19.4, 34, 8.8], 'rest', 'name', 4.7, 'ink', mid),
  ...wide('title', 'photo', [35, 29, 34, 7.6], 'title', 'text', 2.7, 'brandText'),
  // without a photo the band is almost twice as wide
  ...bySide(LONG, '!photo', [84, -3, 4.6, 59.98], (w, at) => shape('edge', w, at, 'edge')),
  ...bySide(LONG, '!photo', [61.6, -3, 24, 59.98], (w, at) => band(w, at, { turn: true, cap: true })),
  text('nameAr', 'both !photo', [4.5, 10.6, 53.6, 11.6], ['$nameAr'], 'name', 6.6, 'ink', mid),
  text('nameEn', 'both !photo', [4.5, 22, 53.6, 7.6], ['$nameEn'], 'name', 4.9, 'ink', { ...end, ...mid }),
  text('titleAr', 'both !photo', [4.5, 30.8, 53.6, 3.6], ['$titleAr'], 'text', 2.6, 'brandText'),
  text('titleEn', 'both !photo', [4.5, 35, 53.6, 3.6], ['$titleEn'], 'text', 2.45, 'brandText', end),
  ...wide('first', '!photo', [4.5, 12.3, 53.6, 10], 'first', 'big', 8.4, 'ink'),
  ...wide('rest', '!photo', [4.5, 24, 53.6, 8.6], 'rest', 'name', 5.4, 'ink', mid),
  ...wide('title', '!photo', [4.5, 33.2, 53.6, 3.8], 'title', 'text', 2.7, 'brandText'),
  // the company and the staff number
  ...bySide(LONG, 'logo photo', [35, 43.4, 17, 6.6], (w, at) => logo(w, at, 'end')),
  ...bySide(LONG, 'logo !photo', [4.5, 43.4, 24, 6.6], (w, at) => logo(w, at, 'end')),
  ...office(LONG, '!logo photo', [35, 45.2, 20, 5.6], 2.1, 2, 'ink', 'end'),
  ...office(LONG, '!logo !photo', [4.5, 45.2, 36, 4], 2.4, 2.3, 'ink', 'end'),
  ...number(LONG, 'photo', [57, 45, 12, 4.4], 'soft'),
  ...number(LONG, '!photo', [46.1, 45, 12, 4.4], 'soft'),
] }
const weaveBack: Look = { id: 'weave', kind: 'card', part: 'back', w: LONG, h: SHORT, layers: [
  shape('ground', '', full(LONG, SHORT), 'cream'),
  ...ofOffice('cloth', 'band', [-3, -3, LONG + 6, 9.6], { cap: true }),
  ...ofOffice('cloth', 'band', [-3, 6.4, LONG + 6, 9.6], { cap: true }, '!code'),
  ...found('both !code', [44.7, 24.4, 36.4, 0], 'ar', 'ink', 'soft'),
  shape('rule', 'both !code officeAr', [42.7, 24.6, 0.2, 18.6], 'line'),
  ...found('both !code', [4.5, 24.4, 36.4, 0], 'en', 'ink', 'soft', 0.94),
  ...found('ar !code', [4.5, 23, 76.6, 0], 'ar', 'ink', 'soft', 1.24),
  ...found('en !code', [4.5, 23, 76.6, 0], 'en', 'ink', 'soft', 1.18),
  ...code(4.5, 15.4),
  ...found('both code', [35, 10.4, 46.1, 0], 'ar', 'ink', 'soft', 0.94),
  ...found('both code', [35, 31.4, 46.1, 0], 'en', 'ink', 'soft', 0.88),
  ...found('ar code', [35, 17, 46.1, 0], 'ar', 'ink', 'soft', 1.1),
  ...found('en code', [35, 17, 46.1, 0], 'en', 'ink', 'soft', 1.05),
] }

// ---- Axis, standing up: the photo hangs from the top at the axis, and both languages run away from it
const AX = SHORT / 2, HALF = AX - 5.6, RIGHT = AX + 1.6
/** The columns are narrow, so a long name takes three lines, and the job title goes down before it. */
const who = { stack: 'who' } as const
const axisFront: Look = { id: 'axis', kind: 'card', part: 'front', w: SHORT, h: LONG, layers: [
  shape('ground', '', full(SHORT, LONG), 'paper'), ...band('', full(SHORT, LONG), { colors: ['tint'] }, 'lines'),
  photo('both photo', [AX - 15, -3, 30, 40]),
  shape('edge', 'both !photo', [AX - 6, -3, 12, 4], 'edge'),
  ...band('both !photo', [AX - 6, -3, 12, 40], { turn: true, cap: true }),
  shape('axis', 'both', [AX - 0.15, 38.4, 0.3, 50.2], 'brand'),
  text('firstAr', 'both', [4, 38.4, HALF, 6.2], ['$firstAr'], 'name', 5.2, 'ink'),
  text('firstEn', 'both', [RIGHT, 38.4, HALF, 6.2], ['$firstEn'], 'name', 4.9, 'ink'),
  text('restAr', 'both', [4, 46.1, HALF, 12.6], ['$restAr'], 'name', 3.7, 'ink', { ...who, grows: true }),
  text('restEn', 'both', [RIGHT, 46.1, HALF, 12.6], ['$restEn'], 'name', 3.5, 'ink', { ...who, grows: true }),
  text('titleAr', 'both', [4, 59.8, HALF, 9.4], ['$titleAr'], 'text', 2.35, 'brandText', who),
  text('titleEn', 'both', [RIGHT, 59.8, HALF, 9.4], ['$titleEn'], 'text', 2.35, 'brandText', who),
  text('number', 'both', [RIGHT, 68.8, HALF, 4], ['$number'], 'strong', 2.9, 'soft'),
  logo('both logo', [4, 73.4, HALF, 7.8], 'start'),
  text('officeAr', 'both !logo', [4, 74.6, HALF, 6.4], ['$officeAr'], 'strong', 2.2, 'ink'),
  text('officeEn', 'both !logo', [RIGHT, 74.6, HALF, 6.4], ['$officeEn'], 'strong', 2.2, 'ink'),
  // one language: the photo hangs at the side where it begins
  ...bySide(SHORT, '!both photo', [16, -3, 40.98, 47], (w, at) => photo(w, at)),
  ...bySide(SHORT, '!both !photo', [37.5, -3, 12, 4], (w, at) => shape('edge', w, at, 'edge')),
  ...bySide(SHORT, '!both !photo', [37.5, -3, 12, 46], (w, at) => band(w, at, { turn: true, cap: true })),
  ...tall('first', '', [4.5, 46.4, 45, 10], 'first', 'big', 8, 'ink'),
  ...tall('rest', '', [4.5, 57, 45, 8.8], 'rest', 'name', 5, 'ink', mid),
  ...tall('title', '', [4.5, 66.4, 45, 7], 'title', 'text', 2.7, 'brandText'),
  ...bySide(SHORT, '!both logo', [4.5, 75, 20, 6.4], (w, at) => logo(w, at, 'end')),
  text('officeAr', 'ar !logo', [4.5, 76.6, 28, 4], ['$officeAr'], 'strong', 2.2, 'ink', end),
  text('officeEn', 'en !logo', [SHORT - 32.5, 76.6, 28, 4], ['$officeEn'], 'strong', 2.2, 'ink', end),
  ...number(SHORT, '!both', [33.5, 76.6, 16, 4], 'soft'),
] }
/** The logo in one colour, or the name of the office. */
const nameplate = (when: string, [x, y, w, h]: At): Layer[] => [
  logo(`logo ${when}`, [x, y, w, h], 'center', 'onBrand'),
  text('nameplate', `!en !logo ${when}`, [4.5, y, 44.98, h], ['$officeAr'], 'big', 5, 'onBrand', { ...centre, stand: 'middle' }),
  text('nameplate', `en !logo ${when}`, [4.5, y, 44.98, h], ['$officeEn'], 'big', 4.8, 'onBrand', { ...centre, stand: 'middle' }),
]
const axisBack: Look = { id: 'axis', kind: 'card', part: 'back', w: SHORT, h: LONG, layers: [
  shape('ground', '', full(SHORT, LONG), 'brand'), ...ofOffice('lines', 'lines', full(SHORT, LONG), { colors: ['brandLine'] }),
  ...nameplate('!code', [9, 8, 36, 14]),
  shape('axis', '!code officeAr', [AX - 0.15, 25, 0.3, 6], 'onBrand'),
  shape('axis', '!code !officeAr officeEn', [AX - 0.15, 25, 0.3, 6], 'onBrand'),
  ...found('both !code', [4.5, 34, 44.98, 0], 'ar', 'onBrand', 'softBrand', 1, centre),
  shape('axis', 'both !code officeAr', [AX - 0.15, 55, 0.3, 4], 'onBrand'),
  ...found('both !code', [4.5, 61.4, 44.98, 0], 'en', 'onBrand', 'softBrand', 0.94, centre),
  ...found('ar !code', [4.5, 40, 44.98, 0], 'ar', 'onBrand', 'softBrand', 1.18, centre),
  ...found('en !code', [4.5, 40, 44.98, 0], 'en', 'onBrand', 'softBrand', 1.12, centre),
  ...nameplate('code', [11, 4.4, 32, 7.6]),
  ...code(AX - CODE / 2, 14.6, true),
  ...found('both code', [4.5, 44, 44.98, 0], 'ar', 'onBrand', 'softBrand', 0.94, centre),
  ...found('both code', [4.5, 64.6, 44.98, 0], 'en', 'onBrand', 'softBrand', 0.88, centre),
  ...found('ar code', [4.5, 48, 44.98, 0], 'ar', 'onBrand', 'softBrand', 1.18, centre),
  ...found('en code', [4.5, 48, 44.98, 0], 'en', 'onBrand', 'softBrand', 1.12, centre),
] }

// ---- Letter, lying down: the photo or the first letter fills one side
const letterFront: Look = { id: 'letter', kind: 'card', part: 'front', w: LONG, h: SHORT, layers: [
  shape('ground', '', full(LONG, SHORT), 'brand'),
  ...bySide(LONG, 'photo', [-3, -3, 40, 59.98], (w, at) => photo(w, at)),
  text('initialAr', '!en !photo', [2.5, 3, 34, 48], ['$initialAr'], 'poster', 26, 'onBrand', big),
  text('initialEn', 'en !photo', [LONG - 36.5, 3, 34, 48], ['$initialEn'], 'poster', 30, 'onBrand', big),
  text('nameAr', 'both', [41, 4.4, 40.1, 13], ['$nameAr'], 'name', 6, 'onBrand', mid),
  text('nameEn', 'both', [41, 17.6, 40.1, 7.4], ['$nameEn'], 'name', 4.6, 'onBrand', mid),
  text('titleAr', 'both', [61.8, 27, 19.3, 9.8], ['$titleAr'], 'text', 2.35, 'softBrand'),
  text('titleEn', 'both', [41, 27, 19.3, 9.8], ['$titleEn'], 'text', 2.25, 'softBrand'),
  ...wide('first', '', [41, 8.6, 40.1, 10], 'first', 'big', 8.4, 'onBrand'),
  ...wide('rest', '', [41, 20.2, 40.1, 9], 'rest', 'name', 5.2, 'onBrand', mid),
  ...wide('title', '', [41, 30, 40.1, 7.6], 'title', 'text', 2.7, 'softBrand'),
  ...bySide(LONG, 'logo', [41, 43.4, 18, 6.6], (w, at) => logo(w, at, 'end', 'onBrand')),
  ...office(LONG, '!logo', [41, 45.4, 27, 4], 2.1, 2, 'onBrand', 'end'),
  ...number(LONG, '', [69.1, 45, 12, 4.4], 'onBrand'),
] }
const letterBack: Look = { id: 'letter', kind: 'card', part: 'back', w: LONG, h: SHORT, layers: [
  shape('ground', '', full(LONG, SHORT), 'paper'),
  ...found('both !code', [44.7, 6.2, 36.4, 0], 'ar', 'ink', 'soft'),
  ...found('both !code', [4.5, 6.2, 36.4, 0], 'en', 'ink', 'soft', 0.94),
  ...found('ar !code', [4.5, 6.2, 76.6, 0], 'ar', 'ink', 'soft', 1.1),
  ...found('en !code', [4.5, 6.2, 76.6, 0], 'en', 'ink', 'soft', 1.05),
  // below: the logo in its own colours, or the first letter of the company
  logo('logo !code', [22.8, 31, 40, 17], 'center'),
  colleagues('cloth', 'band', '!logo !code', [-3, 31, LONG + 6, 14], { cap: true }),
  text('markAr', '!en !logo !code', [4.5, 28.4, 76.6, 22], ['$markAr'], 'poster', 30, 'brandText', big),
  text('markEn', 'en !logo !code', [4.5, 28.4, 76.6, 22], ['$markEn'], 'poster', 34, 'brandText', big),
  ...code(4.5, 14),
  ...found('both code', [35, 6.2, 46.1, 0], 'ar', 'ink', 'soft', 0.98),
  ...found('both code', [35, 28.6, 46.1, 0], 'en', 'ink', 'soft', 0.92),
  ...found('ar code', [35, 15, 46.1, 0], 'ar', 'ink', 'soft', 1.1),
  ...found('en code', [35, 15, 46.1, 0], 'en', 'ink', 'soft', 1.05),
] }

export const OTHER_FORMAT = {
  weave: { front: weaveFront, back: weaveBack },
  axis: { front: axisFront, back: axisBack },
  letter: { front: letterFront, back: letterBack },
}

// ---- the backs of cards.ts, once more with a place for a code

/** stays: the parts that have the same place with a code. Everything else gives way to it, and comes back when there is none. */
const withCode = (back: Look, stays: string[], layers: Layer[]): Look => ({
  ...back,
  layers: [...back.layers.map(layer => (stays.includes(layer.id) ? layer : { ...layer, when: `${layer.when} !code` })), ...layers],
})

export const BACKS_WITH_CODE = {
  weave: withCode(CARDS.weave.back, ['ground'], [
    ...ofOffice('cloth', 'band', [-3, -3, SHORT + 6, 11.6], { cap: true }, 'code'),
    ...code(AX - CODE / 2, 11.4),
    ...found('both code', [4.5, 41, 44.98, 0], 'ar', 'ink', 'soft', 0.98),
    shape('rule', 'both code officeAr', [4.5, 61.6, 44.98, 0.2], 'line'),
    ...found('both code', [4.5, 63.8, 44.98, 0], 'en', 'ink', 'soft', 0.94),
    ...found('ar code', [4.5, 47, 44.98, 0], 'ar', 'ink', 'soft', 1.24),
    ...found('en code', [4.5, 47, 44.98, 0], 'en', 'ink', 'soft', 1.18),
  ]),
  axis: withCode(CARDS.axis.back, ['ground', 'lines'], [
    ...code(5.5, 14, true),
    shape('axis', 'code officeAr', [36.4, 5, 0.3, 44], 'onBrand'),
    shape('axis', 'code !officeAr officeEn', [36.4, 5, 0.3, 44], 'onBrand'),
    ...found('both code', [39, 6.4, 42.1, 0], 'ar', 'onBrand', 'softBrand', 0.98),
    ...found('both code', [39, 28.8, 42.1, 0], 'en', 'onBrand', 'softBrand', 0.92),
    ...found('ar code', [39, 15, 42.1, 0], 'ar', 'onBrand', 'softBrand', 1.1),
    ...found('en code', [39, 15, 42.1, 0], 'en', 'onBrand', 'softBrand', 1.05),
  ]),
  letter: withCode(CARDS.letter.back, ['ground'], [
    ...found('both code', [4.5, 6.6, 44.98, 0], 'ar', 'ink', 'soft'),
    ...found('both code', [4.5, 30, 44.98, 0], 'en', 'ink', 'soft', 0.94),
    ...found('ar code', [4.5, 7.6, 44.98, 0], 'ar', 'ink', 'soft', 1.24),
    ...found('en code', [4.5, 7.6, 44.98, 0], 'en', 'ink', 'soft', 1.18),
    ...code(AX - CODE / 2, 54.6),
  ]),
}
