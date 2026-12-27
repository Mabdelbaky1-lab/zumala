// The pages that are compared: every look in three versions, with the people who have ever made trouble.
import { VISITOR } from '../lib/examples/look.ts'
import { dress, forPerson, type Design, type Kind, type Look } from '../../src/lib/design.ts'
import { detailsFor, pagePdf, printPdf } from '../../src/lib/handover.ts'
import { layout } from '../../src/lib/layout.ts'
import { OCCASIONS } from '../../src/lib/occasions.ts'
import type { Page, TextItem } from '../../src/lib/page.ts'
import { text } from '../../src/lib/parts.ts'
import type { Office, Person } from '../../src/lib/person.ts'
import { teamCloth } from '../../src/lib/poster.ts'
import { START } from '../../src/lib/settings.ts'
import { withoutMarks } from '../../src/lib/text.ts'
import { FACES } from '../../src/lib/type.ts'
import { every, everyCard, here, jobFor, OFFICE, onEvery, person, titleOf } from './office.ts'

/** pdf: the file for the print shop with this page in it. letters: a sheet on which every line of all pages stands once. */
export type Case = { name: string; kind: Kind | 'letters'; page: () => Page; pdf?: () => Promise<Blob | Uint8Array> }

export const LONG: Person = {
  id: 'long',
  number: '000123456789',
  nameAr: 'عبد الرحمن بن عبد العزيز بن محمد المثال مبارك',
  nameEn: 'Abdulrahman bin Abdulaziz Al-Mithal Mubarak-Harrington',
  titleAr: 'مساعد المدير العام لشؤون التخطيط والتطوير والعلاقات الدولية',
  titleEn: 'Assistant Director General for Planning, Development and International Relations',
  mobile: '+966 00 555 0199',
  phone: '+966 00 123 4567 ext 1234',
  email: 'abdulrahman.bin.abdulaziz@international.example.com',
  photo: '0101 Waleed Al-Saffar.jpg',
}
const SHORT: Person = { id: 'short', nameAr: 'ليلى' }

/** Every mixture that has ever gone wrong somewhere: numbers, addresses and English words inside an Arabic line. */
const MIXED: Look = {
  id: 'mixed', kind: 'signature', w: 420, h: 168, layers: [
    ['هاتف ', '$mobile', ' تحويلة 214'],
    ['البريد: ', '$email', ' (', '$web', ')'],
    ['$titleAr', ' - IT Support - ', '$number'],
    ['Call هدى on ', '$mobile'],
    ['٢٠٢٦/١٢/٢٤ و 24/12/2026، 100%'],
    ['المكتب ', '$officePhone', '، الجوال ', '$mobile'],
    ['Tel ', '$officePhone', ' (', '$mobile', ') هدى'],
  ].map((words, i) => text(`mixed${i}`, '', [0, i * 24, 420, 24], words, 'mail', 12, '#1b1f24')),
}
const FACTS = {
  ar: { course: 'السلامة عند العمل على ارتفاع', place: 'الرياض', reason: 'مشروع مظلات المدارس', hours: '6 ساعات' },
  en: { course: 'Working safely at height', place: 'Riyadh', reason: 'the school shades project', hours: '6 hours' },
}

let known: Case[] | undefined
export function cases(): Case[] {
  if (known) return known
  const all = pieces()
  return (known = [...all, ...sheets(all)])
}

function pieces(): Case[] {
  const { logo: _logo, ...noLogo } = OFFICE, out: Case[] = []
  function add(design: Design, who: Person, office: Office = OFFICE, more = ''): void {
    const { kind } = design, page = () => layout(forPerson(design, who), detailsFor(who, design, office), here.kit)
    const pdf = kind === 'card' || kind === 'certificate' ? () => printPdf(jobFor([who], [design], office), kind, true)
      : kind === 'poster' ? () => pagePdf(page(), here.pictures, 'Poster', true)
      : undefined
    out.push({ name: `${titleOf(design)}${more}${office === noLogo ? ' no logo' : ''} / ${who.id}`, kind, page, pdf })
  }
  const ordinary = person('p2'), noPhoto = person('p7'), noArabic = person('p9'), longest = person('p29')
  const difficult = [ordinary, noPhoto, noArabic, longest, LONG, SHORT, { ...longest, id: 'smaller', smaller: true }]
  const some = [ordinary, noPhoto, longest, LONG]

  // Signatures and cards with everybody who is difficult. One in three has an office without a logo.
  const shown = { hidden: false }
  for (const [parts, people] of [
    [{}, difficult],
    [{ logo: shown }, some],
    [{ photo: shown }, some],
    [{ photo: shown, logo: shown }, some],
  ] as const) {
    const pictures = Object.keys(parts).map(part => ` with ${part}`).join('')
    for (const [d, design] of every('signature', {}, onEvery('signature', parts)).entries()) {
      for (const [p, who] of people.entries()) add(design, who, (d + p) % 3 === 2 && !pictures.includes('logo') ? noLogo : OFFICE, pictures)
    }
  }
  for (const [d, design] of everyCard().entries()) {
    for (const [p, who] of (design.part === 'back' ? [ordinary] : difficult).entries()) {
      add(design, who, (d + p) % 3 === 2 ? noLogo : OFFICE)
    }
  }

  // On greetings and certificates these people take turns.
  let turn = 0
  const next = () => difficult[turn++ % difficult.length]!
  for (const [i, day] of OCCASIONS.entries()) {
    const settings = { day, letters: [undefined, 'hand', 'kufi'][i % 3], dayColours: i % 2 === 0 }
    for (const design of every('greeting', settings, i > 2 ? onEvery('greeting', { photo: shown }) : {})) {
      add(design, next(), turn % 4 ? OFFICE : noLogo)
    }
  }
  // The large words of every day in all three kinds of letters, so that each of them also stands on the sheets of letters
  for (const day of OCCASIONS) for (const letters of [undefined, 'hand', 'kufi']) {
    for (const design of every('greeting', { day, letters })) if (design.id === 'words' && design.part === 'chat') add(design, ordinary)
  }
  const list = [...here.people, ...difficult], people = difficult.map(({ id }) => id)
  for (const kind of ['thanks', 'attended', 'finished'] as const) {
    const settings = { kind, facts: FACTS, signer: 'p1', date: '2026-12-23', people, letters: { thanks: undefined, attended: 'hand', finished: 'kufi' }[kind] }
    for (const design of every('certificate', settings, {}, list)) add(design, next(), OFFICE, ` ${kind}`)
  }

  // What the looks do not have, looks that somebody changed by hand, and the poster of the team.
  for (const who of [ordinary, noPhoto, LONG]) add(dress(VISITOR, { colour: START.colour }), who)
  for (const who of difficult) add(dress(MIXED, { colour: START.colour }), who)
  const byHand = {
    nameAr: { scale: 1.3 },
    nameEn: { scale: 0.85, color: '#ffd84a' as const },
    titleAr: { dx: -1, dy: 1.5 },
    photo: { corners: 1 },
    number: { scale: 1.2 },
  }
  for (const kind of ['signature', 'card', 'greeting'] as const) {
    const changes = onEvery(kind, byHand)
    for (const design of kind === 'card' ? everyCard(changes) : every(kind, {}, changes)) {
      if (design.version === 'both' && design.part !== 'back') add(design, ordinary, OFFICE, ' changed')
    }
  }
  for (const version of ['both', 'ar', 'en'] as const) add(dress(teamCloth(here.people), { colour: START.colour, version }), { id: 'team' })
  return out
}

/** Every different word of all pieces once, black on white. Here only the letters count, not their place on a piece. */
function sheets(all: Case[]): Case[] {
  const words = new Map<string, TextItem>(), pages: Page[] = [], air = 12
  for (const item of all.flatMap(({ page }) => page().items)) {
    if (item.kind !== 'text') continue
    const size = SIZE[item.font === FACES.hand.ar.family ? 'hand' : 'other']
    for (const { text, dir } of item.lines) for (const word of text.split(' ').filter(withoutMarks)) {
      words.set([word, item.font, item.weight, item.spacing].join('|'), {
        ...item, size,
        color: '#000000',
        lines: [{ text: word, dir, x: 0, base: 0, w: 0 }],
      })
    }
  }
  let x = air, y = air, tall = 0
  for (const item of [...words.values()].sort((a, b) => a.size - b.size)) {
    const { font, weight, size, spacing } = item, line = item.lines[0]!, { up, down } = here.kit.rise(font, weight)
    const w = (here.kit.width(line.text, font, weight) + spacing * (line.text.length - 1)) * size, h = Math.ceil((up + down) * size)
    if (x + w > SHEET.w - air) { x = air; y += tall + air; tall = 0 }
    if (!pages.length || y + h > SHEET.h - air) {
      pages.push({ kind: 'poster', unit: 'px', w: SHEET.w, h: SHEET.h, bleed: 0, items: [] })
      x = y = air
      tall = 0
    }
    const { items } = pages.at(-1)!
    items.push({
      ...item,
      id: `word${items.length}`,
      box: { x, y, w, h },
      lines: [{ ...line, x, base: Math.round(y + up * size), w }],
    })
    x += Math.ceil(w) + 3 * air
    tall = Math.max(tall, h)
  }
  return pages.map((page, i) => ({ name: `sheet ${i + 1} of letters`, kind: 'letters', page: () => page }))
}
const SHEET = { w: 2000, h: 1600 }
/**
 * In pixels. Below 256 Chrome sets each letter on a whole pixel in height. In the face that climbs this would move them, so
 * there they are larger.
 */
const SIZE = { hand: 260, other: 96 }
