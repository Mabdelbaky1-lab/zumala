// Awning, Lines, Band and Quiet: the calm looks, without a woven band. A field in the colour of the company stands at the head, and what
// its edge and its ground are like is the whole difference between them. Signature, card in both formats, certificate.
import { colleagues, found, full, office, ofOffice } from './cards.ts'
import { centred } from './certificates.ts'
import type { Colour } from './colour.ts'
import type { Layer, Look, Rim } from './design.ts'
import { bySide, logo, mirrored, photo, shape, text, type At } from './parts.ts'
import type { Version } from './person.ts'
import { contact, people, withoutPictures } from './signatures.ts'

export type Style = 'awning' | 'lines' | 'band' | 'quiet'
const each = <Made>(make: (style: Style) => Made): Record<Style, Made> =>
  ({ awning: make('awning'), lines: make('lines'), band: make('band'), quiet: make('quiet') })
/** The same layers, but only when this holds too. */
const only = (when: string, layers: Layer[]): Layer[] => layers.map(layer => ({ ...layer, when: `${layer.when ?? ''} ${when}`.trim() }))

const BLEED = 3
/**
 * The field from one height of the page to another, over its whole width. count and drop: how many scallops an awning has, and how far
 * they hang down. foot: at the foot of the page, so they stand on its upper edge. Quiet has a thin bar at the edge of the page instead.
 */
function field(style: Style, w: number, from: number, to: number, { count = 0, drop = 0, bar = 2, foot = false }): Layer[] {
  const at = (y: number, h: number): At => [-BLEED, y, w + 2 * BLEED, h]
  if (style === 'quiet') return [shape('edge', '', foot ? at(to - bar, bar + BLEED) : at(-BLEED, bar + BLEED), 'brand')]
  const one = w / count, hidden = one / 2 + 1 // the round corners at the other end lie under the field
  const scallops = Array.from({ length: count + 2 }, (_, i) => {
    const isLight = i % 2 === 0, y = foot ? from - drop : to - hidden
    return shape(isLight ? 'hem' : 'roof', '', [(i - 1) * one, y, one, drop + hidden], isLight ? 'tint' : 'brand', { radius: one / 2 })
  })
  const area = foot ? at(from, to - from + BLEED) : at(-BLEED, to + BLEED)
  return [
    ...(style === 'awning' ? scallops : []),
    shape('roof', '', area, 'brand'),
    ...(style === 'lines' ? ofOffice('lines', 'lines', area, { colors: ['brandLine'] }) : []),
  ]
}

// ---- Cards

const SHORT = 53.98, LONG = 85.6, EDGE = 4.5
const end = { align: 'end' } as const, middle = { stand: 'middle' } as const, mid = { align: 'center', stand: 'middle' } as const
/** A name beside its twin grows upwards from its line, rather a little smaller than broken. One that stands alone has more room below. */
const low = { stand: 'bottom', oneLine: true } as const, alone = { min: 0.35, oneLine: 0.8 } as const
/** What is written on the field. Quiet has none, so there the words stand on white, and the logo keeps its colours. */
const inkOn = (style: Style): Colour => (style === 'quiet' ? 'ink' : 'onBrand')
const logoOn = (style: Style, when: string, at: At, side: 'start' | 'center'): Layer =>
  logo(when, at, side, style === 'quiet' ? undefined : 'onBrand')
/** How wide the scallops of a card are, nearly: they fill its width. */
const SCALLOP = 6
const onCard = (w: number, foot = false) => ({ count: Math.round(w / SCALLOP), drop: 6.6, foot })

/** The photo in its frame. Without a photo the first letter of the name stands there. */
function framed(style: Style, when: string, at: At): Layer[] {
  const [x, y, w, h] = at, rim: Rim = { by: 0.7, fill: style === 'quiet' ? 'tint' : 'paper' }, place: At = [x + 1.4, y + 2, w - 2.8, h - 4]
  return [
    photo(`${when} photo`, at, { radius: 1, rim }),
    shape('letterGround', `${when} !photo`, at, 'tint', { radius: 1, rim }),
    text('initialAr', `${when} !en !photo`, place, ['$initialAr'], 'poster', 13, 'brandText', { ...mid, min: 0.4 }),
    text('initialEn', `${when} en !photo`, place, ['$initialEn'], 'poster', 15, 'brandText', { ...mid, min: 0.4 }),
  ]
}
/** The staff number below a line, between the words for it, which stand where their language begins. */
const numbered = (when: string, [x, y, w]: [x: number, y: number, w: number]): Layer[] => only('number', [
  shape('rule', when, [x, y, w, 0.3], 'brand'),
  text('number', when, [x + 14.6, y + 1.6, w - 29.2, 4.4], ['$number'], 'strong', 3.7, 'brandText', mid),
  text('numberWordEn', `${when} !ar`, [x, y + 1.6, 14, 4.4], ['Staff no.'], 'text', 2.3, 'soft', middle),
  text('numberWordAr', `${when} !en`, [x + w - 14, y + 1.6, 14, 4.4], ['الرقم الوظيفي'], 'text', 2.3, 'soft', middle),
])

/** How far the field reaches down, and where the photo begins. */
const UPRIGHT = {
  awning: { field: 16.5, photo: 20.2 }, lines: { field: 35, photo: 17.2 }, band: { field: 28, photo: 16.7 }, quiet: { field: 0, photo: 17.2 },
}
function uprightFront(style: Style): Look {
  const w = SHORT, inner = w - 2 * EDGE, on = inkOn(style), one = mirrored(w), top = UPRIGHT[style]
  const half = (inner - 2) / 2, beside = (inner - 14) / 2 // two names of the office, with nothing or with the logo between them
  return { id: style, kind: 'card', part: 'front', w, h: LONG, layers: [
    shape('ground', '', full(w, LONG), 'paper'), ...field(style, w, 0, top.field, onCard(w)),
    logoOn(style, 'both logo', [w / 2 - 6, 4.6, 12, 7.6], 'center'), logoOn(style, '!both logo', [w / 2 - 13, 4.2, 26, 8.4], 'center'),
    text('officeAr', 'both logo', [w - EDGE - beside, 4.6, beside, 7.8], ['$officeAr'], 'strong', 2.6, on, middle),
    text('officeEn', 'both logo', [EDGE, 4.6, beside, 7.8], ['$officeEn'], 'strong', 2.5, on, middle),
    text('officeAr', 'both !logo', [w - EDGE - half, 4.6, half, 7.8], ['$officeAr'], 'strong', 3, on, middle),
    text('officeEn', 'both !logo', [EDGE, 4.6, half, 7.8], ['$officeEn'], 'strong', 2.9, on, middle),
    text('officeAr', 'ar !logo', [EDGE, 4.6, inner, 7.8], ['$officeAr'], 'big', 4, on, mid),
    text('officeEn', 'en !logo', [EDGE, 4.6, inner, 7.8], ['$officeEn'], 'big', 3.9, on, mid),
    ...framed(style, '', [w / 2 - 11, top.photo, 22, 27.5]),
    text('nameAr', 'both', [EDGE, 47.9, inner, 7.1], ['$nameAr'], 'name', 4.5, 'ink', low),
    text('titleAr', 'both', [EDGE, 57.4, inner, 3.8], ['$titleAr'], 'text', 2.7, 'soft'),
    text('nameEn', 'both', [EDGE, 61.6, inner, 5.8], ['$nameEn'], 'name', 4.3, 'ink', low),
    text('titleEn', 'both', [EDGE, 68.7, inner, 5.7], ['$titleEn'], 'text', 2.7, 'soft'),
    ...one('name', '', [EDGE, 52, inner, 13.4], 'name', 'name', 6, 'ink', alone),
    ...one('title', '', [EDGE, 66.4, inner, 7.2], 'title', 'text', 3, 'soft'),
    ...numbered('', [EDGE, 75.4, inner]),
  ] }
}

/** The same, and where the names begin: beside the photo and below the field. */
const WIDE = {
  awning: { field: 11, photo: 18.6, names: 19.6 }, lines: { field: 21, photo: 14, names: 23 },
  band: { field: 17, photo: 13, names: 19.6 }, quiet: { field: 0, photo: 13, names: 13 },
}
function wideFront(style: Style): Look {
  const w = LONG, h = SHORT, on = inkOn(style), one = mirrored(w), top = WIDE[style], y = top.names, column = 51.1, from = w - EDGE - column
  return { id: style, kind: 'card', part: 'front', w, h, layers: [
    shape('ground', '', full(w, h), 'paper'), ...field(style, w, 0, top.field, onCard(w)),
    ...bySide(w, 'logo', [66, 3.4, 15, 6.4], (when, at) => logoOn(style, when, at, 'start')),
    ...office(w, 'logo', [31, 3.4, 33, 6.4], 3, 2.9, on, 'start', 'strong', middle),
    ...office(w, '!logo', [31, 3.4, 50.1, 6.4], 4, 3.8, on, 'start', 'big', middle),
    ...framed(style, '!en', [EDGE, top.photo, 22, 27.5]), ...framed(style, 'en', [w - EDGE - 22, top.photo, 22, 27.5]),
    text('nameAr', 'both', [from, y - 1.8, column, 7.1], ['$nameAr'], 'name', 4.5, 'ink', low),
    text('titleAr', 'both', [from, y + 7.6, column, 3.6], ['$titleAr'], 'text', 2.6, 'soft'),
    text('nameEn', 'both', [from, y + 11, column, 5.6], ['$nameEn'], 'name', 4.2, 'ink', { ...low, ...end }),
    text('titleEn', 'both', [from, y + 18, column, 26.6 - y], ['$titleEn'], 'text', 2.6, 'soft', end),
    ...one('name', '', [from, y + 2, column, 12], 'name', 'name', 6, 'ink', alone),
    ...one('title', '', [from, y + 15, column, 6.8], 'title', 'text', 2.9, 'soft'),
    ...numbered('!en', [from, 45.2, column]), ...numbered('en', [EDGE, 45.2, column]),
  ] }
}

/** 26 mm is what the contact of a person with a long job title needs: smaller squares would not come out of every printer. */
const CODE = 26
const codeAt = (x: number, y: number, rim?: Rim): Layer[] => {
  const code = { id: 'code', kind: 'code', box: { x, y, w: CODE, h: CODE }, color: '#000000', ...(rim && { rim }) } as const
  return [{ ...code, when: 'codeWeb', holds: ['https://', { field: 'web' }] }, { ...code, when: 'codeContact', holds: 'contact' }]
}
/** Who gets a lost card back. The telephone stands on the field, once for both languages. */
const request = (version: Version, [x, y, w]: [x: number, y: number, w: number], lang: 'ar' | 'en', k: number): Layer[] =>
  found(version, [x, y, w, 0], lang, 'ink', 'soft', k).filter(({ id }) => id !== 'officePhone')
/** A line that belongs to the office, and is only there when the office has a name. */
const ofNamed = (make: (when: string) => Layer): Layer[] => ['!en officeAr', 'en officeEn'].map(make)

/** The lower part of a back. from: where it begins. In Quiet a line stands there instead of an edge. */
const lower = (style: Style, w: number, h: number, from: number): Layer[] => [
  ...field(style, w, from, h, onCard(w, true)),
  ...(style === 'quiet' ? ofNamed(when => shape('rule', when, [EDGE, from, w - 2 * EDGE, 0.3], 'brand')) : []),
]
/** The logo or the name of the office. Before it has one, the word for colleagues stands there, woven, or drawn as lines. */
const signOf = (style: Style, w: number, logoAt: At, nameAt: At): Layer[] => [
  logoOn(style, 'logo', logoAt, 'center'),
  text('nameplate', '!en !logo', nameAt, ['$officeAr'], 'big', 5, inkOn(style), mid),
  text('nameplate', 'en !logo', nameAt, ['$officeEn'], 'big', 4.8, inkOn(style), mid),
  ...(style === 'lines' ? [] : [colleagues('cloth', 'band', '!logo', [-BLEED, nameAt[1], w + 2 * BLEED, nameAt[3]], { cap: true })]),
]

function uprightBack(style: Style): Look {
  const w = SHORT, h = LONG, inner = w - 2 * EDGE, on = inkOn(style), soft = style === 'quiet' ? 'soft' : 'softBrand', from = 50.9
  return { id: style, kind: 'card', part: 'back', w, h, layers: [
    shape('ground', '', full(w, h), 'paper'),
    ...only('!code', [
      ...lower(style, w, h, from),
      ...request('both', [EDGE, 6, inner], 'ar', 1), ...request('both', [EDGE, 25.4, inner], 'en', 0.96),
      ...request('ar', [EDGE, 11, inner], 'ar', 1.24), ...request('en', [EDGE, 11, inner], 'en', 1.18),
      ...signOf(style, w, [w / 2 - 14, from + 4.6, 28, 14], [EDGE, from + 4.6, inner, 14]),
      ...ofNamed(when => text('officePhone', when, [EDGE, from + 20.6, inner, 4.6], ['$officePhone'], 'strong', 3.2, on, mid)),
      ...ofNamed(when => text('web', when, [EDGE, from + 26, inner, 4], ['$web'], 'text', 2.7, soft, mid)),
    ]),
    // The code takes the place of the logo. The name of the office stands in the request
    ...only('code', [
      ...lower(style, w, h, 48.9),
      ...request('both', [EDGE, 5, inner], 'ar', 0.98), ...request('both', [EDGE, 23.4, inner], 'en', 0.94),
      ...request('ar', [EDGE, 10, inner], 'ar', 1.24), ...request('en', [EDGE, 10, inner], 'en', 1.18),
      ...ofNamed(when => text('officePhone', when, [EDGE, 78.9, inner, 3.6], ['$officePhone'], 'strong', 2.7, on, mid)),
    ]),
    ...codeAt(w / 2 - CODE / 2, 51.3, { by: 1, fill: 'paper' }),
  ] }
}

function wideBack(style: Style): Look {
  const w = LONG, h = SHORT, inner = w - 2 * EDGE, on = inkOn(style), soft = style === 'quiet' ? 'soft' : 'softBrand'
  const from = 29, column = 36.4, right = w - EDGE - column
  return { id: style, kind: 'card', part: 'back', w, h, layers: [
    shape('ground', '', full(w, h), 'paper'),
    ...only('!code', [
      ...lower(style, w, h, from),
      ...request('both', [right, 5, column], 'ar', 1), ...request('both', [EDGE, 5, column], 'en', 0.96),
      ...request('ar', [EDGE, 5, inner], 'ar', 1.06), ...request('en', [EDGE, 5, inner], 'en', 1.02),
      ...signOf(style, w, [6.5, from + 5.6, 26, 13.4], [EDGE, from + 5, 34, 14.6]),
      ...ofNamed(when => text('officePhone', when, [41, from + 6.6, 40.1, 4.6], ['$officePhone'], 'strong', 3.2, on, mid)),
      ...ofNamed(when => text('web', when, [41, from + 12.4, 40.1, 4], ['$web'], 'text', 2.7, soft, mid)),
    ]),
    // The field is too low for a code, so it stands on white beside the request, and the field gets lower still
    ...only('code', [
      ...lower(style, w, h, 46.6),
      ...request('both', [35, 4.6, 46.1], 'ar', 0.94), ...request('both', [35, 21.6, 46.1], 'en', 0.9),
      ...request('ar', [35, 9.4, 46.1], 'ar', 1.1), ...request('en', [35, 9.4, 46.1], 'en', 1.05),
      ...ofNamed(when => text('officePhone', when, [EDGE, 47.1, 37, 3.7], ['$officePhone'], 'strong', 2.6, on, middle)),
      ...ofNamed(when => text('web', when, [w - EDGE - 37, 47.1, 37, 3.7], ['$web'], 'text', 2.5, on, { ...end, ...middle })),
    ]),
    ...codeAt(EDGE, 6.4),
  ] }
}

export const FOUR_STYLES = each(style => ({
  upright: { front: uprightFront(style), back: uprightBack(style) }, wide: { front: wideFront(style), back: wideBack(style) },
}))

// ---- Signatures: coloured table cells on top, and below them the same rows for all four

const MAIL = 440, CELL = 20
/** A roof with a scalloped edge, as far as a mail can show one: every second cell is left open. They begin where the language begins. */
const awning = [['!ar', 0], ['ar', CELL]].flatMap(([when, first]) =>
  Array.from({ length: MAIL / CELL / 2 }, (_, i) => shape('roof', String(when), [Number(first) + 2 * CELL * i, 4, CELL, 8], 'brand')))
const stripe = (y: number, h: number): Layer => shape('roof', '', [0, y, MAIL, h], 'brand')
/** y: where the name begins. */
const STRIPS: Record<Style, { y: number; layers: Layer[] }> = {
  awning: { y: 23, layers: [stripe(0, 4), ...awning] },
  lines: { y: 22, layers: [stripe(0, 2), stripe(5, 2), stripe(10, 2)] },
  band: { y: 19, layers: [stripe(0, 8)] },
  quiet: { y: 0, layers: [] },
}
export const STYLE_SIGNATURES = each(style => {
  const { y, layers } = STRIPS[style]
  return withoutPictures({
    id: style, kind: 'signature', w: MAIL, h: y + 125, layers: [...layers, ...people(y, 'soft', 'brandText'), ...contact(y + 70)],
  })
})

// ---- Certificates, A4 on its side

const A4 = { w: 297, h: 210 }, FOOT = 4.6
/** words: how much lower than on Axis all of them stand, so that they are in the middle between head and foot. */
const HEADS = {
  awning: { field: 12, words: 22 }, lines: { field: 25, words: 21 }, band: { field: 20, words: 18.5 }, quiet: { field: 0, words: 10.5 },
}
export const STYLE_CERTIFICATES = each((style): Look => ({ id: style, kind: 'certificate', ...A4, layers: [
  shape('ground', '', full(A4.w, A4.h), 'paper'),
  ...field(style, A4.w, 0, HEADS[style].field, { count: 22, drop: 15.75, bar: FOOT }),
  shape('edge', '', [-BLEED, A4.h - FOOT, A4.w + 2 * BLEED, FOOT + BLEED], 'brand'),
  ...centred(HEADS[style].words),
] }))
