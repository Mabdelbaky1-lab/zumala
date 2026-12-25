// How a look is written: a wide card for visitors. It is only an example and not one of the looks that the tool offers.
// It uses what those do not need: a code to scan, a ground that fades, wide letters, and a drawing of its own.
import type { Look } from '../../../src/lib/design.ts'
import { bySide, logo, photo, shape, text } from '../../../src/lib/parts.ts'

const W = 85.6, H = 53.98 // mm, the size of a bank card. What runs off the edge begins 3 mm outside, because that edge is cut away.

export const VISITOR: Look = {
  id: 'visitor', kind: 'card', part: 'front', w: W, h: H,
  stacks: { who: 'middle' }, // when a line is missing, the others close up and stay in the middle
  layers: [ // back to front
    shape('ground', '', [-3, -3, W + 6, H + 6], 'deep', { to: 'brand' }),
    // In its own units, only with M, L, C and Z
    {
      id: 'waves',
      kind: 'outline',
      box: { x: -3, y: 40, w: W + 6, h: 17 },
      view: { w: 92, h: 17 },
      opacity: 0.35,
      marks: [
        { d: 'M0 8C15 2 31 14 46 8C61 2 77 14 92 8L92 17L0 17Z', fill: 'mid' },
        { d: 'M0 8C15 2 31 14 46 8C61 2 77 14 92 8', line: 'spark', width: 0.4 },
      ],
    },
    // Arabic letters are joined, so they never get any spacing
    text('headingEn', '!ar', [5, 5, 40, 4], ['VISITOR'], 'strong', 2.8, 'spark', { spacing: 0.25 }),
    text('headingAr', '!en', [45, 5, 35.6, 4], ['زائر'], 'strong', 2.8, 'spark'),
    // On the right in Arabic and with both languages, on the left in English.
    ...bySide(W, 'photo', [62, 12, 18.6, 23.2], (when, at) => photo(when, at, { radius: 1.6 })),
    // "photo": only for people who have one. "!photo": only for people who have none, and then the words get its room.
    ...(['photo', '!photo'] as const).flatMap(when => {
      const w = when === 'photo' ? 40 : 62
      return [
        text(
          'nameAr',
          `!en ${when}`,
          [W - 5 - (when === 'photo' ? 22 : 0) - w, 13, w, 7],
          ['$nameAr'],
          'name',
          5,
          'onDeep',
          { stack: 'who' }),
        text(
          'nameEn',
          `both ${when}`,
          [W - 5 - (when === 'photo' ? 22 : 0) - w, 20.6, w, 5.4],
          ['$nameEn'],
          'name',
          3.8,
          'onDeep',
          { stack: 'who', align: 'end' }),
        text('nameEn', `en ${when}`, [when === 'photo' ? 27 : 5, 13, w, 7], ['$nameEn'], 'name', 5, 'onDeep', { stack: 'who' }),
        text('number', when, [when === 'photo' ? 27 : 5, 27, w, 4], ['No. ', '$number'], 'text', 2.6, 'softDeep', { stack: 'who' }),
      ]
    }),
    ...bySide(W, '', [5, 34, 14.6, 14.6], (when, at) => shape('tile', when, at, 'paper', { radius: 1.2 })),
    ...bySide(
      W,
      '',
      [5.6, 34.6, 13.4, 13.4],
      (when, at) => ({
        id: 'code',
        kind: 'code',
        when,
        box: { x: at[0], y: at[1], w: at[2], h: at[3] },
        holds: [{ field: 'number' }],
        color: '#000000',
      })),
    ...bySide(W, 'logo', [62, 40, 18.6, 8.6], (when, at) => logo(when, at, 'end', 'onDeep')), // in one colour, because the ground is dark
  ],
}
