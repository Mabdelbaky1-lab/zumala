// What the tests share: a ruler of paper, a pen that writes down where every point lands, and a walk through every look.
// Nothing here needs a browser or a font. The same looks go through real browsers in test/browser.
import { SET_AT, type Pen } from '../../src/lib/canvas.ts'
import type { Changes } from '../../src/lib/change.ts'
import { dress, formatOf, type Choices, type Design, type Layer, type Look, type QrCode } from '../../src/lib/design.ts'
import { detailsFor } from '../../src/lib/handover.ts'
import { layout, type Kit } from '../../src/lib/layout.ts'
import { LOOKS, lookOf } from '../../src/lib/looks.ts'
import { OCCASIONS, written, type Occasion } from '../../src/lib/occasions.ts'
import type { Box, Page, TextItem } from '../../src/lib/page.ts'
import type { Details, Office, Person, Version } from '../../src/lib/person.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import type { Lang } from '../../src/lib/text.ts'
import { certificateWords, hours, type Certificate, type Facts } from '../../src/lib/words.ts'

/** Every sign is half an em wide. The ink is that of the highest and the lowest letters of the handwritten face, as measured. */
export const paper: Kit = {
  width: text => lettersIn(text) * 0.5,
  rise: () => ({ up: 0.9, down: 0.3 }),
  ink: () => ({ up: 1.36, down: 0.45, left: 0, right: 0 }),
  picture: name => (name === 'gone' ? undefined : name === 'wide' ? { w: 400, h: 100 } : { w: 480, h: 600 }),
}

const lettersIn = (text: string) => [...text.replace(/[\u200E\u200F\u202A\u202C]/g, '')].length
/** The same with the average letter and ink of the names in the sample, as measured in their real face. */
export const usual: Kit = { ...paper, width: text => lettersIn(text) * 0.475, ink: () => ({ up: 0.75, down: 0.3, left: 0, right: 0 }) }

// ---- small pages, made for one question

export const COLOUR = '#1c50a8'
type Words = (string | { field: string })[]
export const text = (id: string, x: number, y: number, w: number, h: number, words: Words, more: object = {}): Layer =>
  ({ id, box: { x, y, w, h }, kind: 'text', words, face: 'mail', size: 10, color: '#112233', ...more }) as Layer
export const mail = (...layers: Layer[]): Design => dress(
  { id: 'm', kind: 'signature', w: 200, h: Math.max(...layers.map(({ box }) => box.y + box.h)), layers },
  { colour: COLOUR })
export const card = (layers: Layer[], stacks?: Look['stacks']): Design => dress(
  { id: 'c', kind: 'card', w: 85.6, h: 53.98, layers, ...(stacks && { stacks }) },
  { colour: COLOUR })

// ---- every look

/** Signatures, cards with front and back in both formats, greetings in all shapes, certificates. */
export const PAGES: Look[] = Object.values(LOOKS).flat().flatMap(({ pages, upright = [], wide = [], withCode = [] }) =>
  [...pages, ...upright, ...wide, ...withCode.filter(page => !pages.includes(page))])
export const pageOf = (kind: keyof typeof LOOKS, id: string, part?: Look['part']): Look =>
  PAGES.find(page => page.kind === kind && page.id === id && (!part || page.part === part))!
/** The format of a card is named when it is not the one of the look. */
export function titleOf(look: Look & { code?: QrCode }): string {
  const { kind, id, part, code } = look, format = formatOf(look), turned = kind === 'card' && format !== formatOf(lookOf('card', id).pages[0]!)
  return [kind, id, turned && format, part, code].filter(Boolean).join(' ')
}
/** What a code on this page can hold, if it has a place for one. */
export const codesOf = ({ layers }: Look): (QrCode | undefined)[] =>
  (layers.some(({ kind }) => kind === 'code') ? [undefined, 'web', 'contact'] : [undefined])
export const VERSIONS: Version[] = ['both', 'ar', 'en']
export const daysOf = ({ kind }: Look): (Occasion | undefined)[] => (kind === 'greeting' ? OCCASIONS : [undefined])

const FACTS: Record<Lang, Facts> = {
  ar: {
    office: 'غيمة للمظلات',
    reason: 'مشروع مظلات المدارس',
    course: 'السلامة عند العمل في الأماكن المرتفعة',
    place: 'الرياض',
    date: written('2026-12-23', 'ar'),
    hours: hours(6, 'ar'),
  },
  en: {
    office: 'Ghaima Shades',
    reason: 'the school shades project',
    course: 'Working safely at height',
    place: 'Riyadh',
    date: written('2026-12-23', 'en'),
    hours: hours(6, 'en'),
  },
}
const SIGNED = { signerAr: 'وليد الصفار', signerEn: 'Waleed Al-Saffar', signerTitleAr: 'المدير العام', signerTitleEn: 'General Manager' }
/** A look with everything that it can show switched on. Whether there is a photo or a logo is up to the person and the office. */
export const dressed = (look: Look, {
  changes = {}, texts, kind = 'thanks', ...choices
}: Partial<Choices> & { kind?: Certificate } = {}): Design =>
  dress(look, {
    colour: COLOUR,
    ...(look.kind === 'certificate' && { usual: certificateWords(kind, FACTS) }),
    texts: { ...(look.kind === 'certificate' && SIGNED), ...texts },
    ...choices,
    changes: { ...changes, photo: { hidden: false, ...changes.photo }, logo: { hidden: false, ...changes.logo } } satisfies Changes,
  })

/** The thirty of the sample, and people of two more offices: other colours, a title before the name, an office with a long name. */
const others = (office: Office, rows: [nameEn: string, nameAr: string, titleEn: string, titleAr: string][]): [Office, Person][] =>
  rows.map(([nameEn, nameAr, titleEn, titleAr], i) =>
    [
      office,
      {
        id: `q${i}`,
        nameEn, nameAr, titleEn, titleAr,
        number: `000${7 + i}`,
        mobile: `+966 00 135 790${i}`,
        email: `${nameEn.replace('Dr. ', '').split(' ')[0]!.toLowerCase()}@example.net`,
      },
    ])
export const EVERYONE: [Office, Person, colour: string][] = [
  ...SAMPLE_PEOPLE.map((person): [Office, Person, string] => [SAMPLE_OFFICE, person, COLOUR]),
  ...others(
    {
      officeAr: 'كثيب للمساحة والخرائط',
      officeEn: 'Katheeb Survey & Maps',
      addressAr: 'طريق النموذج 40، الرياض',
      addressEn: '40 Model Road, Riyadh',
      officePhone: '+966 00 246 8000',
      web: 'example.org',
      home: 'SA',
    },
    [
      ['Ghada Al-Rassam', 'غادة الرسام', 'Cartographer', 'رسّامة خرائط'],
      ['Nasser Al-Dalil', 'ناصر الدليل', 'Survey Team Leader', 'رئيس فريق المساحة'],
      ['Samuel Otieno', 'صامويل أوتينو', 'Drone Operator', 'مشغّل طائرة مسح'],
    ]).map(([office, person]): [Office, Person, string] => [office, person, '#ffc42e']),
  ...others(
    {
      officeAr: 'عيادة رمّانة للأطفال',
      officeEn: 'Rummana Children’s Clinic',
      addressAr: 'شارع العيّنة 7، الرياض',
      addressEn: '7 Specimen Street, Riyadh',
      officePhone: '+966 00 135 7900',
      web: 'example.net',
      home: 'SA',
    },
    [
      ['Dr. Hind Al-Rayhani', 'د. هند الريحاني', 'Paediatrician', 'طبيبة أطفال'],
      ['Dr. Bassam Al-Zahhar', 'د. بسّام الزهار', 'Paediatric Dentist', 'طبيب أسنان أطفال'],
      ['Marisol Cruz', 'ماريسول كروز', 'Nurse', 'ممرضة'],
    ]).map(([office, person]): [Office, Person, string] => [office, person, '#b3203d']),
]
/** One page for every person, every language, with and without a photo, with and without a logo, and the back of a card with every code. */
export function* each(
  look: Look,
  choices: Parameters<typeof dressed>[1] = {},
  people = EVERYONE,
): Generator<{ page: Page; who: Details; design: Design; title: string }> {
  const designs = new Map<string, Design>()
  for (const [office, person, colour] of people) for (const version of VERSIONS) for (const code of codesOf(look)) {
    const design = designs.get(colour + version + code) ?? dressed(look, { colour, version, ...(code && { code }), ...choices })
    designs.set(colour + version + code, design)
    for (const photo of ['', 'p']) for (const logo of ['', 'l']) {
      const who = detailsFor({ ...person, photo }, design, { ...office, logo })
      yield {
        page: layout(design, who, paper),
        who, design,
        title: [titleOf(design), person.nameEn, version, photo && 'photo', logo && 'logo', choices.day].filter(Boolean).join(', '),
      }
    }
  }
}

export const textsOf = (page: Page): TextItem[] => page.items.filter(item => item.kind === 'text')
export const inside = (a: Box, b: Box, eps = 1e-6): boolean =>
  a.x >= b.x - eps && a.y >= b.y - eps && a.x + a.w <= b.x + b.w + eps && a.y + a.h <= b.y + b.h + eps
export const touch = (a: Box, b: Box, eps = 1e-6): boolean =>
  a.x < b.x + b.w - eps && b.x < a.x + a.w - eps && a.y < b.y + b.h - eps && b.y < a.y + a.h - eps

// ---- a pen that does the sums of a canvas itself

export type Call = { name: string; numbers: number[]; other: unknown[] }
/** Writes down where every point really lands, whatever was moved or scaled before. widthOf: in em, as the ruler of a page. */
export function record(widthOf = (line: string) => [...line].length / 2): { pen: Pen<string>; calls: Call[] } {
  let now = { x: 0, y: 0, kx: 1, ky: 1 }, state: Record<string, unknown> = {}
  const kept: [typeof now, typeof state][] = [], calls: Call[] = []
  const X = (v: number) => now.x + v * now.kx
  const Y = (v: number) => now.y + v * now.ky
  const note = (name: string, numbers: number[], ...other: unknown[]) => { calls.push({ name, numbers, other }) }
  const own: Record<string, (...a: any[]) => unknown> = {
    save: () => { kept.push([now, { ...state }]) },
    restore: () => { [now, state] = kept.pop()! },
    measureText: line => ({ width: widthOf(line) * SET_AT }),
    translate: (x, y) => { now = { ...now, x: X(x), y: Y(y) } }, scale: (x, y) => { now = { ...now, kx: now.kx * x, ky: now.ky * y } },
    moveTo: (x, y) => note('moveTo', [X(x), Y(y)]), lineTo: (x, y) => note('lineTo', [X(x), Y(y)]),
    bezierCurveTo: (a, b, c, d, x, y) => note('bezierCurveTo', [X(a), Y(b), X(c), Y(d), X(x), Y(y)]),
    rect: (x, y, w, h) => note('rect', [X(x), Y(y), w * now.kx, h * now.ky]),
    fillRect: (x, y, w, h) => note('fillRect', [X(x), Y(y), w * now.kx, h * now.ky], state.fillStyle),
    roundRect: (x, y, w, h, r) => note('roundRect', [X(x), Y(y), w * now.kx, h * now.ky, r * now.kx]),
    fillText: (t, x, y) => note('fillText', [X(x), Y(y), now.kx], t, state.font, state.direction, state.fillStyle),
    drawImage: (p, a, b, c, d, x, y, w, h) => note('drawImage', [X(x), Y(y), w * now.kx, h * now.ky], p, a, b, c, d),
    createLinearGradient: (x, y, u, v) => {
      const stops: unknown[] = []
      note('gradient', [X(x), Y(y), X(u), Y(v)], stops)
      return { addColorStop: (at: number, colour: string) => { stops.push([at, colour]) } }
    },
    fill: () => note('fill', [], typeof state.fillStyle === 'string' ? state.fillStyle : 'fading', state.globalAlpha ?? 1),
    stroke: () => note('stroke', [Number(state.lineWidth) * now.kx], state.strokeStyle, state.lineCap),
    clip: () => note('clip', []), beginPath: () => note('beginPath', []), closePath: () => note('closePath', []),
  }
  return {
    calls,
    pen: new Proxy(
      {},
      {
        get: (_, name: string) => own[name],
        set: (_, name: string, value) => { state[name] = value; return true },
      }) as unknown as Pen<string>,
  }
}
