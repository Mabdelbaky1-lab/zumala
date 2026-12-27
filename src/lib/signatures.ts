// The e-mail signatures Weave, Axis and Letter, 440 px wide, whole pixels only. They are finished without any picture: a logo or a photo
// needs a web address of its own, and many mails arrive with pictures blocked. The page is as high as its last row, and h is the
// height with every row in it: office phone, web address and address are switched off at the start, because every row makes the
// mail longer.
import type { Colour } from './colour.ts'
import type { Layer, Look } from './design.ts'
import { bySide, logo, mirrored, photo, say, shape, text, type At } from './parts.ts'

const W = 440, one = mirrored(W), end = { align: 'end' } as const, off = { hidden: true } as const
type Span = [x: number, w: number]

/** Numbers and addresses read from left to right in both languages. at the right in Arabic: they are told to end there. */
const value = (id: string, when: string, at: At, colour: Colour, more: { hidden?: boolean } = {}): Layer[] =>
  bySide(W, when, at, (w, at) => text(id, w, at, ['$' + id], 'mail', 12, colour, { ...(w.startsWith('!en') && end), ...more }))
/** The same at the left in Arabic, opposite the telephone. */
const opposite = (id: string, when: string, at: At, colour: Colour, more: { hidden?: boolean } = {}): Layer[] =>
  bySide(W, when, at, (w, at) => text(id, w, at, ['$' + id], 'mail', 12, colour, { ...(!w.startsWith('!en') && end), ...more }))
/** The telephone of the person: the mobile number, or the landline of somebody who has no mobile. */
const telephone = (when: string, at: At): Layer[] => [...value('mobile', when, at, 'ink'), ...value('phone', `${when} !mobile`, at, 'ink')]
const address = (when: string, y: number, en: Span, ar: Span): Layer[] => [
  text('addressEn', when, [en[0], y, en[1], 17], ['$addressEn'], 'mail', 12, 'soft', off),
  text('addressAr', when, [ar[0], y, ar[1], 17], ['$addressAr'], 'mail', 12, 'soft', off),
]

export const contact = (y: number): Layer[] => [
  ...telephone('', [300, y, 140, 17]), ...opposite('email', '', [0, y, 292, 17], 'ink'),
  ...value('officePhone', '', [300, y + 19, 140, 17], 'soft', off), ...opposite('web', '', [0, y + 19, 292, 17], 'soft', off),
  ...address('both', y + 38, [0, 214], [226, 214]), ...one('address', '', [0, y + 38, W, 17], 'address', 'mail', 12, 'soft', off),
]
/** Name, job title and office, one below the other, in both languages side by side. */
const pair = (when: string, y: number, en: Span, ar: Span, ink: Colour, accent: Colour, office: Colour): Layer[] => [
  text('nameEn', when, [en[0], y, en[1], 21], ['$nameEn'], 'mailStrong', 16, ink),
  text('nameAr', when, [ar[0], y, ar[1], 21], ['$nameAr'], 'mailStrong', 16, ink),
  text('titleEn', when, [en[0], y + 23, en[1], 17], ['$titleEn'], 'mail', 12, accent),
  text('titleAr', when, [ar[0], y + 23, ar[1], 17], ['$titleAr'], 'mail', 12, accent),
  text('officeEn', when, [en[0], y + 42, en[1], 17], ['$officeEn'], 'mailStrong', 12, office, { link: 'web' }),
  text('officeAr', when, [ar[0], y + 42, ar[1], 17], ['$officeAr'], 'mailStrong', 12, office, { link: 'web' }),
]
const single = (when: string, y: number, [x, w]: Span, ink: Colour, accent: Colour, office: Colour): Layer[] => [
  ...one('name', when, [x, y, w, 23], 'name', 'mailStrong', 18, ink),
  ...one('title', when, [x, y + 25, w, 18], 'title', 'mail', 13, accent),
  ...one('office', when, [x, y + 45, w, 17], 'office', 'mailStrong', 12, office, { link: 'web' }),
]

/** 1, Weave: one coloured cell for each letter of the name, in one thin row on top. */
const strip = (when: string, name: string): Layer => ({
  id: 'strip',
  when,
  kind: 'drawing',
  draw: 'strip',
  of: say(name),
  colors: ['brand', 'deep', 'spark', 'line', 'mid'],
  box: { x: 0, y: 0, w: W, h: 8 },
})
/** Who it is, over the whole width, with a place for a logo or a photo. 60 px high. */
export const people = (y: number, accent: Colour, office: Colour): Layer[] => [
  ...pair('both !logo !photo', y, [0, 214], [226, 214], 'ink', accent, office),
  ...pair('both logo !photo', y, [0, 166], [274, 166], 'ink', accent, office), logo('both logo !photo', [178, y + 2, 84, 56], 'center'),
  ...pair('both photo', y, [0, 174], [266, 174], 'ink', accent, office), photo('both photo', [190, y, 60, 60]),
  ...single('!photo', y, [130, 310], 'ink', accent, office), ...single('photo', y, [130, 236], 'ink', accent, office),
  ...bySide(W, '!both photo', [380, y, 60, 60], (when, at) => photo(when, at)),
  ...bySide(W, '!both logo', [0, y + 2, 110, 56], (when, at) => logo(when, at, 'end')),
]
const weave: Look = { id: 'weave', kind: 'signature', w: W, h: 156, layers: [
  strip('nameAr', '$nameAr'), strip('!nameAr', '$nameEn'), ...people(22, 'brandText', 'soft'),
  shape('rule', '', [0, 92, W, 1], 'line'), ...contact(101),
] }

/** 2, Axis: one vertical line. Arabic runs away from it to the left, English to the right. A logo or a photo stands in the axis itself. */
const AXIS = 219, TWO = 122, ALONE = 159 // the length of the axis with every row beside it
const spine = (when: string, at: At): Layer => shape('axis', when, at, 'brand', { stretch: true })
const axisBoth = (when: string, w: number): Layer[] => [
  ...pair(when, 0, [W - w, w], [0, w], 'ink', 'brandText', 'soft'),
  text('email', when, [0, 68, w, 17], ['$email'], 'mail', 12, 'ink', end),
  text('mobile', when, [W - w, 68, w, 17], ['$mobile'], 'mail', 12, 'ink'),
  text('phone', `${when} !mobile`, [W - w, 68, w, 17], ['$phone'], 'mail', 12, 'ink'),
  text('web', when, [0, 86, w, 17], ['$web'], 'mail', 12, 'ink', end),
  text('officePhone', when, [W - w, 86, w, 17], ['$officePhone'], 'mail', 12, 'ink'),
  ...address(when, 104, [W - w, w], [0, w]),
]
const axisOne = (when: string, [x, w]: Span): Layer[] => [
  ...single(when, 0, [x, w], 'ink', 'brandText', 'soft'),
  ...telephone(`!both ${when}`, [x, 70, w, 17]), ...value('email', `!both ${when}`, [x, 88, w, 17], 'ink'),
  ...value('officePhone', `!both ${when}`, [x, 106, w, 17], 'ink', off),
  ...value('web', `!both ${when}`, [x, 124, w, 17], 'ink', off),
  ...one('address', when, [x, 142, w, 17], 'address', 'mail', 12, 'soft', off),
]
const axis: Look = { id: 'axis', kind: 'signature', w: W, h: ALONE, layers: [
  spine('both !logo !photo', [AXIS, 0, 2, TWO]), ...axisBoth('both !logo !photo', 207),
  spine('both logo !photo', [172, 0, 2, TWO]),
  logo('both logo !photo', [186, 22, 68, 60], 'center'),
  spine('both logo !photo', [266, 0, 2, TWO]),
  ...axisBoth('both logo !photo', 160),
  photo('both photo', [182, 0, 76, TWO], { stretch: true }), ...axisBoth('both photo', 168),
  ...bySide(W, '!both !logo !photo', [438, 0, 2, ALONE], spine), ...axisOne('!logo !photo', [40, 384]),
  ...bySide(W, '!both logo !photo', [320, 0, 2, ALONE], spine),
  ...axisOne('logo !photo', [6, 300]),
  ...bySide(W, '!both logo !photo', [334, 22, 106, 60], (when, at) => logo(when, at, 'center')),
  ...bySide(W, '!both photo', [344, 0, 2, ALONE], spine),
  ...axisOne('photo', [6, 324]),
  ...bySide(W, '!both photo', [358, 0, 82, ALONE], (when, at) => photo(when, at, { stretch: true })),
] }

/**
 * 3, Letter: a solid name plate with the first letter, built from colour and text only, so it stays as it is on a dark screen
 * too. A logo or a photo takes the place of the letter.
 */
const tile = (when: string, at: At): Layer[] => [
  shape('tile', `${when} !photo`, at, 'deep', { stretch: true }),
  photo(`${when} photo`, at, { stretch: true }),
  logo(`${when} logo !photo`, [at[0] + 10, 14, 68, 60], 'center', 'onDeep'),
]
const letter: Look = { id: 'letter', kind: 'signature', w: W, h: 159, layers: [
  shape('plate', '', [0, 0, W, 88], 'brand', { stretch: true }),
  ...bySide(W, '', [352, 0, 88, 88], tile),
  text('initialAr', '!en !logo !photo', [352, 12, 88, 62], ['$initialAr'], 'mailStrong', 42, 'onDeep', { align: 'center' }),
  text('initialEn', 'en !logo !photo', [0, 14, 88, 60], ['$initialEn'], 'mailStrong', 46, 'onDeep', { align: 'center' }),
  ...pair('both', 14, [16, 154], [182, 154], 'onBrand', 'softBrand', 'onBrand'),
  ...single('', 12, [16, 320], 'onBrand', 'softBrand', 'onBrand'),
  ...contact(104),
] }

/** A photo and a logo stay switched off until the office wants them and has a place on the web for them. */
export const withoutPictures = (look: Look): Look => ({
  ...look,
  layers: look.layers.map(layer => (layer.kind === 'picture' ? { ...layer, ...off } : layer)),
})
export const SIGNATURES = { weave: withoutPictures(weave), axis: withoutPictures(axis), letter: withoutPictures(letter) }
