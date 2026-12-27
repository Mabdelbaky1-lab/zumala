// The certificates Weave and Axis, A4 landscape, in mm. No seal, no frame, no ribbon: the person's own band is what makes each one
// a single piece. Those of the other styles are in styles.ts.
import type { Layer, Look } from './design.ts'
import { band, bySide, logo, mirrored, shape, text, type At } from './parts.ts'

// The letters of a name are large, so a long one may shrink further than other words
const W = 297
const H = 210
const one = mirrored(W)
const end = { align: 'end' } as const
const mid = { align: 'center', stand: 'middle' } as const
const name = { min: 0.35 } as const
const full: At = [-3, -3, W + 6, H + 6]
/** Who signs and when: a line to sign on, the name, the job title, and the date on the other side. */
const signed = (when: string, y: number, at: [x: number, w: number], lang: 'Ar' | 'En', more = {}): Layer[] => [
  text('signer' + lang, `${when} signer${lang}`, [at[0], y + 3, at[1], 6], [`$signer${lang}`], 'strong', 4, 'ink', more),
  text('signerTitle' + lang, `${when} signer${lang}`, [at[0], y + 9.4, at[1], 5.4], [`$signerTitle${lang}`], 'text', 3.4, 'soft', more),
]

/** 1, Weave: a wide band along the edge where the language begins. With both languages each one begins at its own side. */
const weave: Look = { id: 'weave', kind: 'certificate', w: W, h: H, layers: [
  shape('ground', '', full, 'cream'),
  ...bySide(W, '', [294, -3, 6, H + 6], (w, at) => shape('edge', w, at, 'edge')),
  ...bySide(W, '', [251, -3, 46, H + 6], (w, at) => band(w, at, { turn: true, cap: true, sides: 3 })),
  ...bySide(W, 'logo', [20, 18, 52, 22], (w, at) => logo(w, at, 'end')),
  text('officeAr', 'ar !logo', [20, 20, 112, 9], ['$officeAr'], 'name', 6.4, 'ink', end),
  text('officeEn', 'en !logo', [W - 132, 20, 112, 9], ['$officeEn'], 'name', 6, 'ink', end),
  text('officeAr', 'both !logo', [133, 20, 104, 9], ['$officeAr'], 'name', 6.4, 'ink'),
  text('officeEn', 'both !logo', [20, 20, 104, 9], ['$officeEn'], 'name', 6, 'ink'),
  text('headingAr', 'both', [133, 50, 104, 34], ['$headingAr'], 'poster', 14.5, 'brandText', { stand: 'bottom' }),
  text('headingEn', 'both', [20, 50, 104, 34], ['$headingEn'], 'poster', 12.4, 'brandText', { stand: 'bottom' }),
  text('beforeAr', 'both', [133, 91, 104, 13], ['$beforeAr'], 'text', 4.2, 'soft'),
  text('beforeEn', 'both', [20, 91, 104, 13], ['$beforeEn'], 'text', 4.2, 'soft'),
  text('nameAr', 'both', [133, 109, 104, 14], ['$nameAr'], 'big', 11, 'ink', name),
  text('nameEn', 'both', [20, 109, 104, 14], ['$nameEn'], 'big', 10.4, 'ink', name),
  text('afterAr', 'both', [133, 129.5, 104, 32], ['$afterAr'], 'text', 4.2, 'soft'),
  text('afterEn', 'both', [20, 129.5, 104, 32], ['$afterEn'], 'text', 4.2, 'soft'),
  ...one('heading', '', [20, 47, 217, 30], 'heading', 'poster', 22, 'brandText', { stand: 'bottom' }),
  ...one('before', '', [20, 90, 217, 9], 'before', 'text', 5.6, 'soft'),
  ...one('name', '', [20, 100.5, 217, 21], 'name', 'big', 17, 'ink', name),
  ...one('after', '', [57, 128, 180, 28], 'after', 'text', 5.2, 'soft'),
  shape('rule', 'both signerAr', [177, 174, 60, 0.3], 'ink'),
  ...signed('both', 174, [177, 60], 'Ar'),
  shape('rule', 'both signerEn', [20, 174, 60, 0.3], 'ink'),
  ...signed('both', 174, [20, 60], 'En'),
  shape('rule', 'ar signerAr', [167, 174, 70, 0.3], 'ink'),
  ...signed('ar', 174, [167, 70], 'Ar'),
  shape('rule', 'en signerEn', [W - 237, 174, 70, 0.3], 'ink'),
  ...signed('en', 174, [W - 237, 70], 'En'),
] }

/** All words on the middle line. From y the first one stands 13.5 mm lower, and the last one ends after 175 mm. */
export const centred = (y: number): Layer[] => [
  logo('both logo', [W / 2 - 27, y + 13.5, 54, 17], 'center'),
  logo('!both logo', [W / 2 - 30, y + 15, 60, 20], 'center'),
  text('officeAr', 'ar !logo', [40, y + 17, W - 80, 12], ['$officeAr'], 'name', 7, 'ink', mid),
  text('officeEn', 'en !logo', [40, y + 17, W - 80, 12], ['$officeEn'], 'name', 6.6, 'ink', mid),
  text('officeAr', 'both !logo', [40, y + 13.5, W - 80, 11], ['$officeAr'], 'name', 6.6, 'ink', mid),
  text('officeEn', 'both !logo', [40, y + 24.5, W - 80, 7], ['$officeEn'], 'name', 4.6, 'ink', mid),
  text('headingAr', 'both', [30, y + 40, W - 60, 17], ['$headingAr'], 'poster', 14, 'brandText', mid),
  text('headingEn', 'both', [30, y + 57, W - 60, 9], ['$headingEn'], 'name', 6.4, 'brandText', mid),
  text('beforeAr', 'both', [30, y + 69.5, W - 60, 7], ['$beforeAr'], 'text', 4.3, 'soft', mid),
  text('beforeEn', 'both', [30, y + 76.3, W - 60, 6], ['$beforeEn'], 'text', 3.8, 'soft', mid),
  text('nameAr', 'both', [30, y + 86, W - 60, 20], ['$nameAr'], 'big', 14, 'ink', { ...mid, ...name }),
  text('nameEn', 'both', [30, y + 106.8, W - 60, 11], ['$nameEn'], 'big', 8.6, 'ink', { ...mid, ...name }),
  text('afterAr', 'both', [48, y + 120.6, W - 96, 15], ['$afterAr'], 'text', 4.3, 'soft', mid),
  text('afterEn', 'both', [48, y + 136.4, W - 96, 13], ['$afterEn'], 'text', 3.8, 'soft', mid),
  ...(['Ar', 'En'] as const).flatMap((L): Layer[] => {
    const when = L.toLowerCase()
    return [
      text('heading' + L, when, [30, y + 44, W - 60, 25], [`$heading${L}`], 'poster', L === 'Ar' ? 20 : 19, 'brandText', mid),
      text('before' + L, when, [30, y + 74, W - 60, 9], [`$before${L}`], 'text', 5, 'soft', mid),
      text('name' + L, when, [30, y + 86, W - 60, 24], [`$name${L}`], 'big', 18, 'ink', { ...mid, ...name }),
      text('after' + L, when, [52, y + 114, W - 104, 24], [`$after${L}`], 'text', 4.8, 'soft', mid),
      shape('rule', `${when} signer${L}`, [W / 2 - 32, y + 158, 64, 0.3], 'ink'),
      ...signed(when, y + 158, [W / 2 - 40, 80], L, { align: 'center' }),
    ]
  }),
  shape('rule', 'both signerAr', [W / 2 + 12, y + 160, 64, 0.3], 'ink'),
  ...signed('both', y + 160, [W / 2 + 12, 64], 'Ar', { align: 'center' }),
  shape('rule', 'both signerEn', [W / 2 - 76, y + 160, 64, 0.3], 'ink'),
  ...signed('both', y + 160, [W / 2 - 76, 64], 'En', { align: 'center' }),
]

/** 2, Axis: everything on the middle line, the band runs once through the whole sheet below. White, with calm lines. */
const axis: Look = { id: 'axis', kind: 'certificate', w: W, h: H, layers: [
  shape('ground', '', full, 'paper'), ...band('', full, { colors: ['tint'] }, 'lines'),
  shape('edge', '', [-3, 201, W + 6, 12], 'edge'), ...band('', [-3, 184, W + 6, 26], { cap: true }),
  ...centred(0),
] }

export const CERTIFICATES = { weave, axis }
