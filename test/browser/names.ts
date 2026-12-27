// Many names in every look. What counts is the real ink of the letters, measured with the real fonts.
import { PLAIN, fontAt, SET_AT, takeFont } from '../../src/lib/canvas.ts'
import { checkPeople } from '../../src/lib/checks.ts'
import { forPerson, type Design } from '../../src/lib/design.ts'
import { detailsFor } from '../../src/lib/handover.ts'
import { layout } from '../../src/lib/layout.ts'
import { mainSheet, openText } from '../../src/lib/list.ts'
import { OCCASIONS } from '../../src/lib/occasions.ts'
import { isGround, meet, SAFE, shapeOf, type Box, type Line, type Page, type TextItem } from '../../src/lib/page.ts'
import { takePeople } from '../../src/lib/people.ts'
import type { Person } from '../../src/lib/person.ts'
import type { Settings } from '../../src/lib/settings.ts'
import { withoutMarks } from '../../src/lib/text.ts'
import { every, everyCard, here, OFFICE, onEvery, person, titleOf } from './office.ts'

const JOBS = [
  { titleAr: 'أخصائي مبيعات', titleEn: 'Sales Specialist' },
  { titleAr: 'مساعد مدير التركيب وصيانة ما بعد البيع', titleEn: 'Assistant Manager for Installation and After-Sales Maintenance' },
]
let names: Person[] = []

/** file: a list with nothing but names. Every second person gets a long job title. */
export async function readNames(file: string): Promise<number> {
  const { table, reading } = await mainSheet(openText(file))
  names = takePeople(table.rows, reading).people.map((who, i) => ({ ...who, number: '0101', ...JOBS[i % 2], photo: person('p2').photo }))
  return names.length
}

const LETTERS = [undefined, 'hand', 'kufi']
type Look = { title: string; design: Design; photo: boolean }
let known: Look[] | undefined
/**
 * Every look with a name on it: cards in both formats, in three versions, with and without a photo, the greetings for all occasions and
 * with all three kinds of letters.
 */
function looks(): Look[] {
  if (known) return known
  const both = (kind: 'signature' | 'card' | 'greeting', make: (changes: Settings['changes']) => Design[]) =>
    [false, true].flatMap(photo => make(onEvery(kind, { photo: { hidden: !photo } }))
      .filter(({ part }) => part !== 'back')
      .map(design => ({ design, photo })))
  const twice = (kind: 'signature' | 'greeting', more = {}) => both(kind, changes => every(kind, more, changes))
  const all = [
    ...twice('signature'), ...both('card', everyCard), ...OCCASIONS.flatMap(day => LETTERS.flatMap(letters => twice('greeting', { day, letters }))),
    ...LETTERS.flatMap(letters => every('certificate', { letters, signer: 'p1' }))
      .map(design => ({ design: { ...design, only: undefined }, photo: false })),
  ]
  return (known = all.map(({ design, photo }) => ({ title: `${titleOf(design)}${photo ? ', photo' : ''}`, design, photo })))
}
export const nameLooks = (): string[] => looks().map(({ title }) => title)

/**
 * One look with all names. torn: names with a line that ends with «بن» or "bin".
 * unnoticed: the pages without a remark although the names stand there far larger than the layout allows.
 * endless: does the layout say so when a name cannot fit at all? The last two are the test of this test.
 */
export function tryNames(index: number) {
  const { design, photo } = looks()[index]!
  const tooLong: string[] = []
  const torn: string[] = []
  const unnoticed: string[] = []
  const remarks: Record<string, string[]> = {}
  const pageFor = ({ photo: picture = '', ...who }: Person) => {
    const one = { ...who, ...(photo && { photo: picture }) }
    return layout(forPerson(design, one), detailsFor(one, design, OFFICE), here.kit)
  }
  const longIn = (page: Page) => page.items.filter(item => item.kind === 'text' && item.fit === 'too long')
  for (const who of names) {
    const page = pageFor(who)
    if (longIn(page).some(isName)) tooLong.push(who.nameEn!)
    if (page.items.some(item => item.kind === 'text' && item.lines.slice(0, -1).some(({ text }) => LEADS_ON.test(withoutMarks(text))))) {
      torn.push(who.nameEn!)
    }
    for (const item of longIn(page)) if (!isName(item)) (remarks[`${item.id} is too long`] ??= []).push(who.nameEn!)
    for (const remark of remarksOn(page)) (remarks[remark] ??= []).push(who.nameEn!)
    if (!remarksOn(enlarged(page)).length) unnoticed.push(who.nameEn!)
  }
  return { tooLong, torn, remarks, unnoticed, endless: longIn(pageFor(ENDLESS)).some(isName) }
}

/** No line may end with one of these: they belong to the word that follows. */
const LEADS_ON = /(^|\s)(بن|آل|في|مع|عبد|أبو|أبي|bin|ibn|al|abu|abdul)$/i
const ENDLESS: Person = {
  id: 'endless',
  nameAr: Array(10).fill('عبدالرحمن بن عبدالعزيز').join(' بن '),
  nameEn: Array(10).fill('Abdulrahman bin Abdulaziz').join(' bin '),
}
const isName = (item: Page['items'][number]): boolean => item.kind === 'text' && /^(name|first|rest)/.test(item.id)
/** A mistake made on purpose. */
function enlarged(page: Page, by = 2.5): Page {
  const larger = (line: Line, { align }: TextItem): Line => ({
    ...line,
    w: line.w * by,
    x: line.x - (align === 'right' ? 1 : align === 'center' ? 0.5 : 0) * line.w * (by - 1),
  })
  return {
    ...page,
    items: page.items.map(item =>
      (item.kind === 'text' && isName(item) ? { ...item, size: item.size * by, lines: item.lines.map(line => larger(line, item)) } : item)),
  }
}

// ---- what the eye would say

type Letters = Line & Pick<TextItem, 'font' | 'weight' | 'size'> & { ink: Box }

function remarksOn(page: Page): string[] {
  const found = new Set<string>(), edge = SAFE[page.kind]
  // A phone covers the ends of an upright picture. One for a chat is seen as it is.
  const phone = page.kind === 'greeting' && shapeOf(page) === 'upright'
  const [top, bottom] = phone ? [250, 270] : [edge, edge]
  const free = { x: edge, y: top, w: page.w - 2 * edge, h: page.h - top - bottom }
  const words = page.items
    .filter(item => item.kind === 'text')
    .map(item => ({ item, lines: item.lines.filter(({ text }) => text.trim()).map(line => lettersOf(item, line)) }))
  // Words may stand on quiet lines and on the sign of a day
  const things = page.items.filter(item => item.kind !== 'text' && item.id !== 'sign' && item.id !== 'lines' && !isGround(page, item.box))
  words.forEach(({ item, lines }, n) => {
    const { id, box, size } = item, hair = 0.03 * size
    if (lines.some(({ ink }) => !within(ink, free, hair))) found.add(`${id} is too near the edge`)
    if (lines.some(({ ink, x, w }) =>
      (ink.x < box.x - hair && x < box.x - hair) || (ink.x + ink.w > box.x + box.w + hair && x + w > box.x + box.w + hair))) {
      found.add(`${id} leaves its place`)
    }
    lines.slice(1).forEach((line, i) => { if (touch(lines[i]!, line)) found.add(`two lines of ${id} touch`) })
    for (const other of words.slice(n + 1)) {
      if (lines.some(a => other.lines.some(b => touch(a, b)))) found.add(`${id} touches ${other.item.id}`)
    }
    for (const [i, thing] of things.entries()) {
      // A shape that holds all the letters hides what lies below it
      const holds = (ink: Box) => things.slice(i).some(({ kind, box }) => kind === 'shape' && within(ink, box, hair))
      if (lines.some(({ ink }) => meet(smaller(ink, hair), thing.box) && !holds(ink))) {
        found.add(`${id} runs into ${thing.id}`)
      }
    }
  })
  return [...found]
}

function lettersOf({ font, weight, size, spacing }: TextItem, line: Line): Letters {
  const { up, down, left, right } = here.kit.ink(line.text, font, weight)
  return {
    ...line,
    font, weight, size,
    ink: { x: line.x - left * size, y: line.base - up * size, w: line.w + (left + (spacing ? 0 : right)) * size, h: (up + down) * size },
  }
}
const smaller = ({ x, y, w, h }: Box, by: number): Box => ({ x: x + by, y: y + by, w: w - 2 * by, h: h - 2 * by })
const within = (a: Box, b: Box, hair: number): boolean =>
  a.x >= b.x - hair && a.y >= b.y - hair && a.x + a.w <= b.x + b.w + hair && a.y + a.h <= b.y + b.h + hair

const glass = document.createElement('canvas').getContext('2d', PLAIN)!, tried = new Map<string, boolean>()
/** Do the letters of two lines touch, or nearly? The first is drawn with a thin rim, and the second only where the first has ink. */
function touch(a: Letters, b: Letters): boolean {
  const rim = 0.05 * Math.min(a.size, b.size), around = smaller(a.ink, -rim)
  if (!meet(around, b.ink)) return false
  const key = JSON.stringify([a.text, a.font, a.size, b.text, b.font, b.size, (a.x - b.x).toFixed(2), (a.base - b.base).toFixed(2)])
  const before = tried.get(key)
  if (before !== undefined) return before
  const scale = Math.min(20, 800 / Math.max(around.w, around.h)), { canvas } = glass
  canvas.width = Math.ceil(around.w * scale)
  canvas.height = Math.ceil(around.h * scale)
  for (const [line, width] of [[a, rim], [b, 0]] as const) {
    const zoom = (line.size * scale) / SET_AT
    glass.setTransform(zoom, 0, 0, zoom, (line.x - around.x) * scale, (line.base - around.y) * scale)
    takeFont(glass, fontAt(line.font, line.weight))
    glass.direction = line.dir
    glass.lineWidth = (2 * width * SET_AT) / line.size
    glass.lineJoin = 'round'
    if (width) glass.strokeText(line.text, 0, 0)
    else glass.globalCompositeOperation = 'source-in'
    glass.fillText(line.text, 0, 0)
  }
  const { data } = glass.getImageData(0, 0, canvas.width, canvas.height), both = data.some((value, i) => i % 4 === 3 && value > 128)
  tried.set(key, both)
  return both
}

// ---- the sample

/** Names of two and three parts, as most lists have them. */
const EVERYDAY = [
  ['محمد الصفار', 'Mohammed Al-Saffar'],
  ['عبدالرحمن الشرباتي', 'Abdulrahman Al-Sharabati'],
  ['نورة خالد الحداد', 'Noura Khalid Al-Haddad'],
  ['عبدالله محمد الوراق', 'Abdullah Mohammed Al-Warraq'],
  ['محمد رفيق النجار', 'Mohammed Rafiq Al-Najjar'],
]
/** What the check says about the finished pages of the sample office and of five people with everyday names, for each look. */
export function sampleStory(): Record<string, string[]> {
  const people = [...here.people, ...EVERYDAY.map(([nameAr, nameEn], i): Person => ({ ...person('p2'), id: `usual${i}`, nameAr, nameEn }))]
  return Object.fromEntries(looks().map(({ title, design }) => [
    title,
    checkPeople(people, {
      shown: [],
      sample: true,
      pages: who => [layout(forPerson(design, who), detailsFor(who, design, OFFICE), here.kit)],
    }).map(({ person = 'all', code }) => `${person} ${code}`),
  ]))
}
