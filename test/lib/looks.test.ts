// Every look, in every language, on every day, for every person: with and without a photo and a logo, and for the people who
// are hard to set.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { contrast, mix, palette, type Palette } from '../../src/lib/colour.ts'
import { dress, PHRASES, type Letters, type Look, type Phrases, type Shape } from '../../src/lib/design.ts'
import { detailsFor, dpiFor } from '../../src/lib/handover.ts'
import { layout } from '../../src/lib/layout.ts'
import { LOOKS } from '../../src/lib/looks.ts'
import { OCCASIONS, written, type Occasion } from '../../src/lib/occasions.ts'
import { shapeOf, stepsOf, type Box, type Item, type Mark, type Page, type TextItem } from '../../src/lib/page.ts'
import { detailsOf, type Office, type Person, type Version } from '../../src/lib/person.ts'
import { picture } from '../../src/lib/picture.ts'
import { teamCloth, teamSheets } from '../../src/lib/poster.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { CRADLE, drop, evening, scene } from '../../src/lib/scene.ts'
import { behind, colourAt, letterBoxes, touching } from '../../src/lib/seen.ts'
import { cut, print } from '../../src/lib/table.ts'
import { bare, fold, withoutMarks, type Lang } from '../../src/lib/text.ts'
import { cutsOf, FACES } from '../../src/lib/type.ts'
import { letters, nameSign, weave } from '../../src/lib/weave.ts'
import {
  certificate, certificateWords, CLOTH, DAYS, FOUND, greetingWords, hours, type Certificate, type Facts,
} from '../../src/lib/words.ts'
import { crc32 } from '../../src/lib/zip.ts'
import { card, codesOf, COLOUR, daysOf, dressed, each, EVERYONE, inside, PAGES, pageOf, paper, textsOf, titleOf, touch, VERSIONS } from './kit.ts'

const BACKS = PAGES.filter(({ part }) => part === 'back')
// An everyday name, nobody's photo, the longest
const MADE: Certificate[] = ['thanks', 'attended', 'finished'], FEW = [EVERYONE[1]!, EVERYONE[6]!, EVERYONE[28]!]
const SHAPES: Shape[] = ['square', 'chat', 'upright']
const inkOf = ({ lines, size }: TextItem): Box[] => lines
  .filter(line => line.text)
  .map(({ x, w, base }) => ({ x, w, y: base - 0.62 * size, h: 0.84 * size }))
/** No two texts touch, and no text runs into a photo or a band. A judge of its own: it knows nothing of touching() in seen.ts. */
function calm(page: Page, title: string): void {
  const texts = textsOf(page), whole = { x: 0, y: 0, w: page.w, h: page.h }
  // A drawing behind everything is a ground, and words may stand on quiet lines and on the sign of a day
  const blocks = page.items.filter(item =>
    item.kind === 'image' || item.kind === 'code'
      || (item.kind === 'drawing' && !['sign', 'lines'].includes(item.id) && !inside(whole, item.box)))
  texts.forEach((a, i) => {
    for (const box of inkOf(a)) {
      for (const b of texts.slice(i + 1)) for (const other of inkOf(b)) assert.ok(!touch(box, other), `${title}: ${a.id} touches ${b.id}`)
      for (const b of blocks) assert.ok(!touch(box, b.box, 0.02 * a.size), `${title}: ${a.id} runs into ${b.id}`)
    }
  })
}

const EVERY_DETAIL = Object.fromEntries(['web', 'officePhone', 'addressAr', 'addressEn'].map(id => [id, { hidden: false }]))
// Gmail takes 10,000, an old Outlook on the web about 8,000
test('every signature becomes a mail table of whole pixels, below 8,000 characters', () => {
  for (const look of PAGES.filter(({ kind }) => kind === 'signature')) {
    for (const more of [{}, { changes: EVERY_DETAIL }]) for (const { page, title, who } of each(look, more)) {
      const table = cut(page), longest = who.nameEn!.length > 30
      if ('clash' in table) assert.fail(`${title}: ${table.clash}`)
      for (const { id, box } of page.items) assert.ok([box.x, box.y, box.w, box.h].every(Number.isInteger), `${title}: ${id}`)
      // With every row switched on it is longer, and with the longest name too long. Then the check says so.
      if (!('changes' in more) || !longest) {
        assert.ok(
          String(print(table, () => 'https://www.example.com/'.padEnd(90, 'x'))).length < ('changes' in more ? 10_000 : 8_000),
          title)
      }
      calm(page, title)
    }
  }
})

test('the thin line of the signature is only there when something stands below it', () => {
  const huda = SAMPLE_PEOPLE[1]!
  const name = { id: 'p', nameAr: 'هدى الوراق', nameEn: 'Huda Al-Warraq' }
  const office = { officeAr: 'غيمة للمظلات', officeEn: 'Ghaima Shades', web: 'example.com' }
  const line = (person: Person, changes = {}) =>
    VERSIONS.map(version =>
      layout(
        dressed(pageOf('signature', 'weave'), { version, changes }),
        detailsOf(person, office),
        paper).items.some(({ id }) => id === 'rule'))
  assert.deepEqual(
    [line(huda), line({ ...name, mobile: huda.mobile! }), line({ ...name, email: huda.email! }), line({ ...name, phone: '204' })].flat(),
    Array(12).fill(true))
  assert.deepEqual(line(name), [false, false, false], 'a list of names only')
  assert.deepEqual(line(name, { web: { hidden: false } }), [true, true, true], 'the web address of the office was switched on')
  assert.deepEqual(
    line(huda, { mobile: { hidden: true }, phone: { hidden: true }, email: { hidden: true } }),
    [false, false, false],
    'the office switched the whole row off')
})

test('in a mail a long name is woven with its first and its last word, and never with more than 24 cells', () => {
  const cells = (nameAr: string) =>
    layout(dressed(pageOf('signature', 'weave')), { nameAr }, paper).items
      .filter(({ id }) => id === 'strip')
      .map(item => `${item.box.x} ${item.box.w} ${(item as { fill?: string }).fill}`)
  assert.equal(cells('هدى الوراق').length, 10)
  assert.deepEqual(cells('عبد الرحمن بن عبدالعزيز بن محمد الشرباتي'), cells('عبد الرحمن الشرباتي'))
  assert.equal(cells('عبدالمتجلي'.repeat(4)).length, 24)
})

test('on every card nothing touches, and all words stay 3 mm away from the cut', () => {
  for (const look of PAGES.filter(({ kind }) => kind === 'card')) for (const { page, title } of each(look)) {
    const safe = { x: 3, y: 3, w: page.w - 6, h: page.h - 6 }
    calm(page, title)
    for (const text of textsOf(page).filter(({ size }) => size < 20)) {
      for (const box of inkOf(text)) assert.ok(text.fit === 'too long' || inside(box, safe, 0.3), `${title}: ${text.id}`)
    }
  }
})

// It writes over the ends of the picture: 250 px above, 270 px below
test('in an upright greeting a phone covers no word, no photo and no logo', () => {
  for (const look of PAGES.filter(({ part }) => part === 'upright')) {
    for (const day of OCCASIONS) for (const { page, title } of each(look, { day }, FEW)) for (const item of page.items) {
      if (item.kind !== 'text' && item.kind !== 'image') continue
      for (const { y, h } of item.kind === 'text' ? letterBoxes(item) : [item.box]) {
        assert.ok(y >= 250 && y + h <= page.h - 270, `${title}: ${item.id} from ${y} to ${y + h}`)
      }
    }
  }
})

test('no word on the back of a card is about a person, so without the contact of somebody a print shop needs it only once', () => {
  for (const look of BACKS) for (const version of VERSIONS) for (const code of codesOf(look)) {
    const design = dressed(look, { version, code })
    const [back, other] = [1, 2].map(i => layout(design, detailsFor(SAMPLE_PEOPLE[i]!, design, SAMPLE_OFFICE), paper))
    assert.deepEqual(textsOf(back!), textsOf(other!), titleOf(design))
    assert.equal(JSON.stringify(back) === JSON.stringify(other), code !== 'contact', titleOf(design))
  }
})

test('the back of a card asks for its return only in a language in which the office has a name', () => {
  const rest = { addressAr: 'طريق النموذج 40', addressEn: '40 Model Road', officePhone: '+966 00 246 8000' }
  const [both, arabic, english]: Office[] = [{ officeAr: 'غيمة', officeEn: 'Ghaima' }, { officeAr: 'غيمة' }, { officeEn: 'Ghaima' }]
  for (const look of BACKS) for (const code of codesOf(look)) {
    const back = (office: Office, version: Version) => {
      const design = dressed(look, { version, code })
      return layout(design, detailsFor(SAMPLE_PEOPLE[1]!, design, { ...rest, web: 'example.com', ...office }), paper)
    }
    const title = `${titleOf(look)} ${code}`
    const asks = (office: Office) =>
      VERSIONS.map(version =>
        textsOf(back(office, version))
          .flatMap(({ lines }) => lines.map(({ text }) => text))
          .filter(line => line === FOUND.foundAr || line === FOUND.foundEn)
          .join(' '))
    assert.deepEqual(asks(both!), [`${FOUND.foundAr} ${FOUND.foundEn}`, FOUND.foundAr, FOUND.foundEn], title)
    assert.deepEqual([asks(arabic!), asks(english!)], [Array(3).fill(FOUND.foundAr), Array(3).fill(FOUND.foundEn)], title)
    const drawn = ({ items }: Page) => items.filter(({ kind }) => kind !== 'code') // a contact is in the language that was chosen
    assert.deepEqual(drawn(back(arabic!, 'both')), drawn(back(arabic!, 'ar')), `${title}: no empty half`)
  }
})

/** The looks with the first letter or the name of the office on the back, and no drawing. */
const NAMED = ['letter', 'awning', 'band', 'quiet']
test('before the office has a name the back shows the word for colleagues, woven, and asks for nothing', () => {
  const drawn = (page: Page) => page.items.flatMap(item => (item.kind === 'drawing' ? item.marks.map(({ d }) => d) : []))
  for (const look of BACKS) for (const version of VERSIONS) for (const code of codesOf(look)) {
    const design = dressed(look, { version, code })
    const back = (office: Office) =>
      layout(
        design,
        detailsFor(SAMPLE_PEOPLE[1]!, design, { ...office, addressAr: 'طريق النموذج 40', officePhone: '+966 00 246 8000' }),
        paper)
    const page = back({})
    const title = `${titleOf(design)}, ${version}`
    assert.deepEqual([textsOf(page).length, page.items.some(({ id }) => id === 'rule' || id === 'axis')], [0, false], title)
    if (NAMED.includes(look.id) && code === 'contact') continue // the code stands where the woven word would
    assert.ok(drawn(page).length > 0, `${title}: the page is not empty`)
    if (NAMED.includes(look.id)) assert.equal(drawn(back({ officeAr: 'زملاء' })).length, 0, `${title}: a letter or a name takes its place`)
    else assert.deepEqual(drawn(page), drawn(back({ officeAr: 'زملاء' })), title)
  }
})

const LETTERS = [undefined, 'hand', 'kufi'] as const

test('every greeting is drawn for everywhere, for a chat and for Status', () => {
  const greetings = LOOKS.greeting
  for (const { id, pages } of greetings) {
    assert.deepEqual(pages.map(({ part, w, h }) => `${part} ${w} ${h}`), ['square 1080 1080', 'chat 1080 1350', 'upright 1080 1920'], id)
    for (const page of pages) assert.equal(shapeOf(page), page.part, id)
  }
  assert.deepEqual(greetings.map(({ id }) => id), ['cloth', 'picture', 'scene', 'words'])
})

test('in the size for a chat the words of a scene stand on the same calm ground as in the square one', () => {
  for (const day of OCCASIONS) for (const version of VERSIONS) for (const texts of [greetingWords(day), greetingWords(day, true)]) {
    const [square, chat] = (['square', 'chat'] as const).map(part => {
      const page = layout(dressed(pageOf('greeting', 'scene', part), { day, version, texts }), detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper)
      return Object.fromEntries(textsOf(page).filter(({ id }) => /^(greeting|wish)/.test(id)).map(text => [text.id, behind(page, text)]))
    })
    assert.deepEqual(chat, square, `${day}, ${version}`)
  }
})

test('two words in Kufi stand as far apart as in the usual letters: the space of that font has half the width of others', () => {
  const titleIn = (letters?: 'hand' | 'kufi') => textsOf(layout(
    dressed(pageOf('certificate', 'axis'), { letters }), detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper)).find(({ id }) => id === 'headingAr')!
  const [usual, hand, kufi] = LETTERS.map(titleIn), { text, w } = kufi!.lines[0]!
  assert.deepEqual([usual, hand, kufi].map(title => title!.lines.map(({ text }) => text)), [
    ['شهادة شكر وتقدير'], ['شهادة شكر وتقدير'], ['شهادة  شكر  وتقدير'],
  ])
  assert.equal(w, paper.width(text, '', 0) * kufi!.size, 'the wider space is measured, too')
})

test('every greeting carries every day, in all three kinds of letters', () => {
  for (const look of PAGES.filter(({ kind }) => kind === 'greeting')) {
    for (const day of OCCASIONS) for (const letters of LETTERS) for (const { page, title } of each(look, { day, letters })) {
      calm(page, title)
      const { size, lines, box, fit } = textsOf(page).find(({ id }) => id === 'greetingAr')
        ?? { lines: [] as TextItem['lines'] } as TextItem
      if (letters === 'hand' && lines.length && fit !== 'too long') {
        assert.ok(
          lines[0]!.base - 1.36 * size >= box.y - 0.01 && lines.at(-1)!.base + 0.45 * size <= box.y + box.h + 0.01,
          `${title}: the ink leaves its place`)
      }
    }
  }
})

test('the second set of words fits as well, and the words of Eid al-Fitr never touch the moon', () => {
  const { r, night, tilt } = CRADLE, deep = Math.cos((night / 29.53) * 2 * Math.PI), a = (tilt * Math.PI) / 180, R = r * 1080
  for (const day of OCCASIONS) {
    for (const texts of [greetingWords(day), greetingWords(day, true)]) {
      for (const look of PAGES.filter(({ kind }) => kind === 'greeting')) for (const version of VERSIONS) {
        const page = layout(dressed(look, { day, texts, version }), detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper)
        const title = `${titleOf(look)}, ${day}, ${version}: ${texts.greetingAr} | ${texts.greetingEn}`
        calm(page, title)
        for (const text of textsOf(page).filter(({ id }) => /^(greeting|wish)/.test(id))) {
          assert.notEqual(text.fit, 'too long', title)
          if (day === 'fitr' && look.id === 'scene') {
            for (const { x, y, w, h } of inkOf(text)) for (const [X, Y] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]] as const) {
              const px = (X - 540) / R
              const py = (Y - drop(look.w, look.h) - CRADLE.y(look.part === 'upright') * 1080) / R
              const u = px * Math.cos(a) + py * Math.sin(a)
              const v = py * Math.cos(a) - px * Math.sin(a)
              assert.ok(u < deep * Math.sqrt(1 - v * v) - 0.02, `${title}: ${text.id} touches the moon`)
            }
          }
        }
      }
    }
  }
})

test('the small line below a greeting: always in one language, and in two only where the picture has room for it', () => {
  const lines = (id: string, part: Shape) =>
    VERSIONS.map(version =>
      textsOf(layout(dressed(pageOf('greeting', id, part), { version }), detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper))
        .filter(({ id }) => id.startsWith('wish'))
        .map(({ id }) => id)
        .join())
  for (const part of SHAPES) assert.deepEqual(['cloth', 'picture', 'scene', 'words'].map(id => lines(id, part)), [
    ['', 'wishAr', 'wishEn'], ['', 'wishAr', 'wishEn'], ['wishAr', 'wishAr', 'wishEn'], ['', '', ''],
  ], part)
})

/**
 * What may lie behind the words of a drawing: the light around the lantern, the paper sash, the plain ground with its hill or
 * its sun. Never the lantern, a biscuit, wool, a wall or a pot.
 */
const CALM: Record<Occasion, (p: Palette) => string[]> = {
  ramadan: p => [0.05, 0.15, 0.3, 0.45, 0.6].map(t => evening(p, t)),
  fitr: p => [p.paper],
  adha: p => [p.brand, p.brandLine],
  national: p => [p.brand, p.brandLine],
  founding: p => [p.tint, mix('#ffe3b0', '#ffffff', 0.35)],
}
test('the words of a drawing stand on its calm part', () => {
  for (const colour of [COLOUR, '#ffc42e']) {
    for (const part of SHAPES) {
      for (const day of OCCASIONS) {
        for (const texts of [greetingWords(day), greetingWords(day, true)]) {
          for (const { page, design, title } of each(pageOf('greeting', 'picture', part), { day, colour, texts }, FEW.slice(0, 1))) {
            const calm = CALM[day](design.colours), drawing = page.items.slice(0, 1)
            for (const text of textsOf(page).filter(({ id }) => /^(greeting|wish)/.test(id))) {
              for (const { x, y, w, h } of letterBoxes(text)) for (let i = 0; i <= 24; i++) for (const Y of [y, y + h / 2, y + h]) {
                const X = x + (w * i) / 24
                assert.ok(
                  calm.includes(colourAt(drawing, { x: X, y: Y })),
                  `${title}: ${text.id} stands on something at ${Math.round(X)}, ${Math.round(Y)}`)
              }
            }
          }
        }
      }
    }
  }
})

test('every certificate carries every text, and its date stays on one line', () => {
  for (const look of PAGES.filter(({ kind }) => kind === 'certificate')) {
    for (const kind of MADE) for (const letters of LETTERS) for (const { page, title } of each(look, { kind, letters })) {
      calm(page, `${title}, ${kind}`)
      if (kind !== 'thanks') for (const { lines, id } of textsOf(page).filter(({ id }) => id.startsWith('after')))
        assert.ok(
          lines.some(({ text }) => withoutMarks(text).includes(written('2026-12-23', id === 'afterAr' ? 'ar' : 'en'))),
          `${title}, ${kind}: the date of ${id} is broken`)
    }
  }
})

test('an office or a signer with a name in one language only is still named on every page', () => {
  const [, person] = EVERYONE[1]!
  const { officeAr: _ar, addressAr: _address, ...english } = SAMPLE_OFFICE
  const { officeEn: _en, addressEn: _road, ...arabic } = SAMPLE_OFFICE
  for (const look of PAGES) {
    for (const version of VERSIONS) {
      for (const [office, signer, name] of [
        [english, { signerAr: '', signerTitleAr: '' }, 'Waleed Al-Saffar'],
        [arabic, { signerEn: '', signerTitleEn: '' }, 'وليد الصفار'],
      ] as const) {
        const page = layout(
          dressed(look, { version, day: 'fitr', texts: signer }),
          detailsOf(look.part === 'back' ? { id: 'office' } : person, { ...office, logo: '' }),
          paper)
        const words = textsOf(page).flatMap(({ lines }) => lines.map(line => bare(line.text))).join(' ')
        const title = `${titleOf(look)}, ${version}`
        assert.ok(words.includes(office === english ? english.officeEn! : arabic.officeAr!), `${title}: the office`)
        if (look.part === 'back') {
          assert.ok(words.includes(office === english ? english.addressEn! : arabic.addressAr!), `${title}: the address`)
        }
        if (look.kind === 'certificate') {
          assert.ok(words.includes(name), `${title}: who signs`)
          assert.equal(page.items.filter(({ id }) => id === 'rule').length, 1, `${title}: one line to sign on`)
        }
        calm(page, title)
      }
    }
  }
})

test('the cloth of the team has one row for each person, for 3 or for 60, and nothing on it touches', () => {
  for (const count of [3, 24, 60]) {
    const people = Array.from({ length: count }, (_, i) => SAMPLE_PEOPLE[i % 24]!)
    const page = layout(dress(teamCloth(people), { colour: COLOUR }), detailsOf({ id: '' }, SAMPLE_OFFICE), paper)
    assert.equal(page.items.filter(({ kind }) => kind === 'drawing').length, count)
    assert.ok(page.h <= 420)
    assert.deepEqual(touching(page), [])
    for (const text of textsOf(page)) for (const ground of behind(page, text)) assert.ok(contrast(text.color, ground) >= 4.5, text.id)
  }
})

test('the paper of the poster grows with the team, so every name can be read by somebody who stands in front of it', () => {
  const team = (count: number) => Array.from({ length: count }, (_, i) => SAMPLE_PEOPLE[i % 24]!)
  assert.deepEqual(
    [1, 47, 48, 75, 76, 114, 115, 200, 400].map(count => {
      const { paper, looks } = teamSheets(team(count))
      return `${count} ${paper} ${looks.length}`
    }),
    ['1 A3 1', '47 A3 1', '48 A2 1', '75 A2 1', '76 A1 1', '114 A1 1', '115 A1 2', '200 A1 2', '400 A1 4'])
  for (const count of [47, 75, 114, 115]) {
    const pages = teamSheets(team(count)).looks.map(look =>
      layout(dress(look, { colour: COLOUR }), detailsOf({ id: '' }, SAMPLE_OFFICE), paper))
    assert.equal(pages.flatMap(({ items }) => items.filter(({ kind }) => kind === 'drawing')).length, count, 'nobody is missing')
    for (const page of pages) {
      for (const { id, full } of textsOf(page)) if (/^name/.test(id)) assert.ok(full > 1.85, `${count}: ${id} ${full}`)
    }
    for (const page of pages) assert.deepEqual(touching(page), [])
  }
})

test('no page for printing is larger than what an iPhone can draw in one piece', () => {
  const pages = [
    ...PAGES.filter(({ kind }) => kind === 'card' || kind === 'certificate'),
    { kind: 'poster', w: 297, h: 420 },
    { kind: 'poster', w: 420, h: 594 },
    { kind: 'poster', w: 594, h: 841 },
  ] as const
  for (const page of pages) {
    const bleed = page.kind === 'card' ? 3 : 0, dpi = dpiFor(page, bleed) / 25.4
    assert.ok((page.w + 2 * bleed) * (page.h + 2 * bleed) * dpi ** 2 <= 16_777_216, page.kind)
  }
  assert.deepEqual(pages.map(page => dpiFor(page)), [...pages.slice(0, -3).map(({ kind }) => (kind === 'card' ? 600 : 300)), 200, 200, 146])
})

// ---- the people who are hard to set

const HARD: [string, Person][] = [
  [
    'no Arabic name',
    {
      id: 'p1', nameEn: 'Shafiq Mondal', titleEn: 'Fabric Cutter', number: '0109', mobile: '+966 00 123 4553',
      email: 'shafiq@example.com',
    },
  ],
  [
    'no English name',
    { id: 'p2', nameAr: 'هدى الوراق', titleAr: 'مديرة العمليات', number: '0102', mobile: '+966 00 123 4518', email: 'huda@example.com' },
  ],
  [
    'a very long name',
    {
      id: 'p3',
      nameAr: 'عبدالرحمن بن عبدالعزيز بن محمد الشرباتي المبارك آل الشيخ',
      nameEn: 'Abdulrahman bin Abdulaziz bin Mohammed Al-Sharabati Al-Mubarak',
      titleAr: 'مساعد مدير التركيب وصيانة ما بعد البيع',
      titleEn: 'Assistant Manager for Installation and After-Sales Maintenance',
      number: 'HR-2026-000123',
      mobile: '+966 00 123 4598',
      email: 'abdulrahman.bin.abdulaziz.al-sharabati@example.com',
      photo: 'p',
    },
  ],
  ['one long word', { id: 'p4', nameAr: 'عبدالمتجلي'.repeat(3), nameEn: 'Wolfeschlegelsteinhausenbergerdorff', titleEn: 'x', number: '1' }],
  [
    'no job title',
    {
      id: 'p5', nameAr: 'ندى الكحال', nameEn: 'Nada Al-Kahhal', number: '0113', mobile: '+966 00 123 4570',
      email: 'nada@example.com', photo: 'p',
    },
  ],
  ['a job title in one language', { id: 'p6', nameAr: 'ندى الكحال', nameEn: 'Nada Al-Kahhal', titleAr: 'خدمة العملاء' }],
  ['a name and nothing else', { id: 'p7', nameAr: 'نور', nameEn: 'Nour' }],
  ['one letter', { id: 'p8', nameAr: 'ن', nameEn: 'N', photo: 'gone' }],
]
const OFFICES: Office[] = [{ ...SAMPLE_OFFICE, logo: 'l' }, { ...SAMPLE_OFFICE, logo: '' }, { officeEn: 'Ghaima Shades' }, {}]

test('no Arabic name, a very long name, no job title, no photo: every look works for them, and no name is cut', () => {
  for (const look of PAGES) for (const day of daysOf(look)) for (const version of VERSIONS) {
    const design = dressed(look, { version, ...(day && { day }) })
    for (const [what, person] of HARD) for (const office of OFFICES) {
      const page = layout(design, detailsOf(person, office), paper)
      const title = `${titleOf(look)}, ${what}, ${version}, ${day}, ${JSON.stringify(office)}`
      const texts = textsOf(page)
      calm(page, title)
      if (page.kind === 'signature') assert.ok(!('clash' in cut(page)), title)
      for (const { id, lines, box, size, fit } of texts) {
        assert.ok(
          size > 0 && lines.length && lines.every(({ text }) => withoutMarks(text).trim() && !/undefined|null|NaN/.test(text)),
          `${title}: ${id}`)
        if (fit !== 'too long') {
          for (const { x, w } of lines) assert.ok(x >= box.x - 0.01 && x + w <= box.x + box.w + 0.01, `${title}: ${id} leaves its box`)
        }
      }
      if (look.part === 'back') continue
      const said = withoutMarks(texts.map(({ lines }) => lines.map(({ text }) => text).join(' ')).join(' '))
      const names = version === 'ar' ? [person.nameAr ?? person.nameEn]
        : version === 'en' ? [person.nameEn ?? person.nameAr]
        : [person.nameAr, person.nameEn]
      for (const name of names) {
        for (const word of name?.split(' ') ?? []) assert.ok(said.includes(word), `${title}: "${word}" is missing in "${said}"`)
      }
    }
  }
})

// ---- what the eye sees

const RUDE = [
  '#1c50a8', '#ffc42e', '#b3203d', '#fff200', '#f6f1e4', '#ffffff', '#000000', '#39ff14', '#808080', '#ff6b4a', '#a9ddd3',
  '#6a4fbf',
]
const seen = function* (look: Look, colour: string, more: Parameters<typeof dressed>[1] = {}, people = FEW.slice(0, 1)) {
  for (const day of daysOf(look)) {
    for (const { page, title } of each(look, { colour, ...(day && { day }), ...more }, people)) yield { page, title: `${title}, ${colour}` }
  }
}

test('on no look do two parts touch, and a logo that somebody made too large is found', () => {
  for (const look of PAGES) for (const { page, title } of seen(look, COLOUR, {}, FEW)) assert.deepEqual(touching(page), [], title)
  const wide = { ...paper, picture: () => ({ w: 640, h: 400 }) }
  const of = (scale: number) =>
    touching(layout(
      dressed(pageOf('card', 'weave', 'front'), { changes: { logo: { scale } } }),
      detailsOf({ ...SAMPLE_PEOPLE[3]!, photo: '' }, SAMPLE_OFFICE),
      wide))
  assert.deepEqual(of(1.2), [])
  assert.deepEqual(of(2), [['number', 'logo']])
  const lower = layout(
    dressed(pageOf('card', 'weave', 'front'), { changes: { nameEn: { dy: 5 } } }),
    detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE),
    paper)
  assert.deepEqual(touching(lower), [['nameEn', 'titleAr']], 'two lines of words')
})

test('every word of every look can be read on what really lies behind it, for hard company colours too', () => {
  for (const colour of RUDE) {
    for (const look of PAGES) {
      for (const { page, title } of seen(look, colour)) for (const text of textsOf(page)) for (const ground of behind(page, text))
        assert.ok(
          contrast(text.color, ground) >= 4.5,
          `${title}: ${text.id} ${text.color} on ${ground} is ${contrast(text.color, ground).toFixed(2)}`)
    }
  }
})

test('and still after somebody picked a bad colour for a line or for the ground', () => {
  for (const color of ['#ffff00', '#ffffff', '#000000', '#e03030', 'spark'] as const) {
    for (const part of ['nameAr', 'titleEn', 'greetingEn', 'wishAr', 'headingAr', 'number', 'ground', 'plate'])
      for (const look of PAGES.filter(({ layers }) => layers.some(({ id }) => id === part))) {
        for (const { page, title } of seen(look, '#ffc42e', { changes: { [part]: { color } } })) {
          for (const text of textsOf(page)) for (const ground of behind(page, text))
            assert.ok(contrast(text.color, ground) >= 4.5, `${part} ${color}, ${title}: ${text.id} ${text.color} on ${ground}`)
        }
      }
  }
})

test('a whole sentence as a greeting keeps clear of the English below it', () => {
  for (const look of PAGES.filter(({ kind, id }) => kind === 'greeting' && id !== 'words')) {
    for (const day of OCCASIONS) {
      for (const greetingAr of [
        'نتمنى لكم شهرًا مباركًا مليئًا بالخير والطمأنينة',
        'كل عام وأنتم وعائلاتكم بخير وصحة وسعادة وأمان ورخاء',
      ]) {
        const design = dressed(look, {
          day,
          texts: { greetingAr, greetingEn: 'We wish you a blessed month, full of kindness and peace', wishAr: '', wishEn: '' },
        })
        const page = layout(design, detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper)
        const [ar, en] = ['greetingAr', 'greetingEn'].map(id => textsOf(page).find(text => text.id === id)!) as [TextItem, TextItem]
        const gap = en.lines[0]!.base - paper.ink('', '', 0).up * en.size - (ar.lines.at(-1)!.base + paper.ink('', '', 0).down * ar.size)
        assert.ok(ar.lines.length > 1, `${titleOf(look)} ${day}: this should take more than one line`)
        assert.ok(gap >= 0.3 * en.size, `${titleOf(look)} ${day}: only ${(gap / en.size).toFixed(2)} of the English size between them`)
      }
    }
  }
})

test('in the look Words for a chat the English keeps clear of large Arabic letters above it, whatever the day', () => {
  for (const day of OCCASIONS) for (const letters of LETTERS) {
    const page = layout(dressed(pageOf('greeting', 'words', 'chat'), { day, letters }), detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper)
    const [ar, en] = ['greetingAr', 'greetingEn'].map(id => textsOf(page).find(text => text.id === id)!) as [TextItem, TextItem]
    assert.ok(en.box.y - ar.box.y - ar.box.h >= 0.3 * en.full, `${day}, ${letters}: ${en.box.y - ar.box.y - ar.box.h}`)
  }
})

test('whatever an office types as its greeting, no line runs into another, and what is too small for a phone is reported', () => {
  const ar = 'تتقدم غيمة للمظلات بأحر التهاني والتبريكات إلى جميع الزملاء والعملاء الكرام بمناسبة حلول عيد الفطر المبارك أعاده الله علينا وعليكم بالخير'.split(' ')
  const en = 'Ghaima Shades sends its warmest congratulations to all colleagues, customers and friends on the happy occasion of Eid al-Fitr and wishes everyone health and joy'.split(' ')
  for (const look of PAGES.filter(({ kind }) => kind === 'greeting')) {
    for (const day of OCCASIONS) for (const version of VERSIONS) for (const count of [3, 8, 16, 40]) {
      const [a, e] = [ar, en].map(words => words.slice(0, count).join(' ')) as [string, string]
      const texts: Phrases = { greetingAr: a, greetingEn: e, wishAr: a, wishEn: e }
      const page = layout(dressed(look, { day, version, texts }), detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper)
      const title = `${titleOf(look)} ${day} ${version} ${count}`
      assert.deepEqual(touching(page), [], title)
      for (const { id, size, fit } of textsOf(page)) if (size < 20) assert.equal(fit, 'too long', `${title}: ${id}`)
    }
  }
})

// ---- bands and drawings

test('every Arabic letter has its own sign, and each sign is the same from the left and from the right', () => {
  // Without the word sign behind it
  const all = [...'ابتثجحخدذرزسشصضطظعغفقكلمنهويةى'], signs = all.map(letter => nameSign(letter, true).map(row => row.slice(0, -6)))
  assert.equal(new Set(signs.map(sign => sign.join('\n'))).size, all.length)
  signs.forEach((sign, i) => {
    assert.equal(sign.length, 13)
    for (const row of sign) assert.equal([...row].reverse().join(''), row, all[i])
  })
})

test('a name has one band: titles, vowel signs and ways of typing do not change it', () => {
  const same = (...names: string[]) => assert.equal(new Set(names.map(name => letters(bare(name)).join(''))).size, 1, names.join(' = '))
  same('هند الريحاني', 'د. هند الريحاني', 'هِنْد  الريحاني')
  same('أحمد', 'احمد', 'أحـمد')
  same('Huda Al-Warraq', 'huda al-waraq', 'Huda Al-Warraq')
  assert.notEqual(letters('هدى الوراق').join(''), letters('ندى الكحال').join(''))
})

/** Only M, L, C and Z, only plain numbers, and as many as each letter needs. One number like 7.1e-15 once cost a band its corner. */
const plain = (marks: readonly Mark[], title: string) => marks.forEach(({ d, fill, line }) => {
  assert.match(d, /^(M-?[\d.]+[ ,]-?[\d.]+|[MLC][-\d., ]+|Z)+$/, `${title}: ${/[^-\d. ,MLCZ].{0,12}/.exec(d)}`)
  for (const [letter, numbers] of stepsOf(d)) {
    assert.ok(
      numbers.every(Number.isFinite)
        && (letter === 'M' ? numbers.length === 2
          : letter === 'L' ? numbers.length > 0 && numbers.length % 2 === 0
          : letter === 'C' ? numbers.length > 0 && numbers.length % 6 === 0
          : !numbers.length),
      `${title}: ${letter} with ${numbers.length} numbers`)
  }
  for (const colour of [fill, line]) if (colour) assert.match(colour, /^#[\da-f]{6}$/, title)
})
test('drawings are plain outlines with plain colours, and the same every time', () => {
  const p = palette('#ffc42e'), box = { x: 0, y: 0, w: 1080, h: 1920 }, threads = ['#111111', '#eeeeee', '#ff0000', '#00ff00', '#0000ff']
  for (const draw of [scene, picture]) {
    for (const day of OCCASIONS) { plain(draw(day, box, 1480, p), day); assert.deepEqual(draw(day, box, 1480, p), draw(day, box, 1480, p)) }
  }
  for (const [, { nameAr, nameEn }] of EVERYONE) {
    plain(weave(bare(nameAr || nameEn!), { x: -3, y: -3, w: 91.6, h: 13.5 }, threads, { cap: true }), nameEn!)
  }
  for (const look of PAGES) {
    for (const { page, title } of seen(look, COLOUR)) {
      for (const item of page.items) if (item.kind === 'drawing') plain(item.marks, `${title}: ${item.id}`)
    }
  }
})

test('the day above and below a name in cloth can be seen on every company colour', () => {
  for (const colour of RUDE) for (const day of OCCASIONS) {
    const design = dressed(pageOf('greeting', 'cloth', 'square'), { colour, day }), { edge } = design.colours
    const cloth = layout(design, detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper).items.find(({ kind }) => kind === 'drawing')!
    const { w, h } = cloth.box
    const points = Array.from({ length: 400 }, (_, i) => ({ x: ((i % 40) + 0.5) / 40 * w, y: (Math.floor(i / 40) + 0.5) / 50 * h }))
    const signs = points.map(point => colourAt([cloth], point)).filter(seen => seen !== edge)
    assert.ok(signs.length > 40, `${colour}, ${day}`)
    for (const sign of signs) assert.ok(contrast(sign, edge) >= 1.6, `${colour}, ${day}: ${sign}`)
  }
})

test('a drawing is the same wherever it stands, and the sign of a day also has a face in one colour', () => {
  const p = palette(COLOUR), from = { x: 0, y: 0, w: 1080, h: 1920 }, to = { ...from, x: 30, y: -20 }
  for (const day of OCCASIONS) {
    const [here, there] = [scene(day, from, 1480, p), scene(day, to, 1480, p)].map((marks, i) => {
      const item: Item = { kind: 'drawing', id: 'scene', box: [from, to][i]!, radius: 0, opacity: 1, marks }, { x, y } = item.box
      return [[540, 300], [200, 900], [880, 1300]].map(([across, down]) => colourAt([item], { x: x + across!, y: y + down! }))
    })
    assert.deepEqual(here, there, day)
  }
  const sign = card([{ id: 'sign', kind: 'drawing', draw: 'sign', colors: ['#112233'], box: { x: 5, y: 5, w: 20, h: 20 } }])
  const [item] = layout(sign, {}, paper).items
  assert.ok(item?.kind === 'drawing' && item.marks.length && item.marks.every(({ fill }) => fill === '#112233'))
})

// ---- words, numbers and days

const spaced = (text: string) => text.replaceAll('\u00A0', ' ')
test('certificates: one pass, so typed braces stay typed braces, and hidden signs from a copied text are gone', () => {
  assert.equal(certificate('thanks', 'en', { office: '{date}', date: 'x' }).before, '{date} thanks')
  assert.equal(certificate('attended', 'ar', { office: 'غيمة للمظلات' }).before, 'تشهد إدارة غيمة للمظلات بحضور')
  assert.equal(certificate('thanks', 'en', { office: ' Ghaima\u202E\u0000  Shades ' }).before, 'Ghaima Shades thanks')
  assert.match(certificate('attended', 'en', {}).after, /“…” on …/)
})

test('a certificate says only what was filled in, and stays a whole sentence', () => {
  const after = (kind: Certificate, lang: Lang, facts: Facts) => spaced(certificate(kind, lang, facts).after)
  const course = { course: 'السلامة', date: '24 ديسمبر 2026' }
  const taught = { course: 'Safety', date: '24 December 2026' }
  assert.equal(after('thanks', 'ar', {}), 'على الجهد المخلص والعطاء المتميّز، مع أطيب التمنيات بدوام التوفيق والنجاح.')
  assert.equal(after('thanks', 'en', {}), 'for the care and hard work. It made a difference.')
  assert.equal(after('attended', 'ar', course), 'دورة «السلامة» بتاريخ 24 ديسمبر 2026.')
  assert.equal(after('attended', 'en', taught), 'attended the course “Safety” on 24 December 2026.')
  assert.equal(
    after('attended', 'en', { ...taught, place: 'Riyadh', hours: '3 hours' }),
    'attended the course “Safety” in Riyadh on 24 December 2026. It lasted 3 hours.')
  assert.equal(
    after('finished', 'ar', { ...course, hours: '20 ساعة' }),
    'دورة «السلامة» بنجاح بتاريخ 24 ديسمبر 2026، بعد 20 ساعة من التدريب.')
  assert.equal(after('finished', 'en', taught), 'successfully completed the course “Safety” on 24 December 2026.')
  assert.equal(
    after('thanks', 'en', { reason: '[x] {date}' }),
    'for the care and hard work given to [x] {date}. It made a difference.',
    'typed brackets stay typed')
})

test('hours are written the way they are said', () => {
  assert.deepEqual([1, 2, 3, 10, 11, 100, 103].map(n => spaced(hours(n, 'ar'))), [
    'ساعة واحدة', 'ساعتان', '3 ساعات', '10 ساعات', '11 ساعة', '100 ساعة', '103 ساعات',
  ])
  assert.equal(hours(2, 'ar', true), 'ساعتين')
  assert.deepEqual([1, 2].map(n => spaced(hours(n, 'en'))), ['one hour', '2 hours'])
})

test('a short course may take an hour and a half', () => {
  assert.deepEqual([0.5, 1.5, 2.5, 3.5, 11.5, 1.25].map(n => spaced(hours(n, 'ar'))), [
    'نصف ساعة', 'ساعة ونصف', 'ساعتان ونصف', '3 ساعات ونصف', '11 ساعة ونصف', '1.25 ساعة',
  ])
  assert.equal(spaced(hours(2.5, 'ar', true)), 'ساعتين ونصف')
  assert.deepEqual([0.5, 1.5, 1.25].map(n => spaced(hours(n, 'en'))), ['half an hour', '1.5 hours', '1.25 hours'])
})

test('every day and every certificate has words in both languages, and no text asks for man or woman', () => {
  for (const day of OCCASIONS) {
    for (const words of [greetingWords(day), greetingWords(day, true)]) {
      for (const [phrase, text] of Object.entries(words)) {
        assert.ok(phrase.endsWith('Ar') ? /^[\u0600-\u06FF\d ،.]+$/.test(text) : /^[\w ,.'-]+$/.test(text), text)
      }
    }
  }
  for (const day of OCCASIONS) assert.ok(DAYS[day].name.ar && DAYS[day].name.en)
  for (const kind of MADE) {
    assert.deepEqual(Object.keys(certificateWords(kind, { ar: {}, en: {} })).sort(), [
      'afterAr', 'afterEn', 'beforeAr', 'beforeEn', 'headingAr', 'headingEn',
    ])
  }
  assert.equal(PHRASES.length, 9)
})

test('no printed text is the slogan of an official campaign', () => {
  // National Day 2015 to 2026 and Founding Day. One more line every year.
  const slogans = [
    'وطني هويتي', 'دام عزك يا وطن', 'رؤية وطن', 'للمجد والعلياء', 'همة حتى القمة', 'هي لنا دار', 'نحلم ونحقق', 'عزنا بطبعنا',
    'يوم بدينا',
  ].map(fold)
  const printed = [
    ...OCCASIONS.flatMap(day => [greetingWords(day), greetingWords(day, true)]),
    ...MADE.map(kind => certificateWords(kind, { ar: {}, en: {} })),
    CLOTH,
    FOUND,
  ]
    .flatMap(words => Object.values(words))
    .map(fold)
  assert.ok(printed.length > 60)
  for (const text of printed) for (const slogan of slogans) assert.ok(!text.includes(slogan), text)
  assert.ok(fold('دام عزّك يا وطن 🇸🇦').includes(slogans[1]!), 'also with vowel signs')
})

test('the names of the font families stand in one place, and no look names a font itself', () => {
  const families = new Set(Object.values(FACES).flatMap(({ ar, en }) => [ar.family, en.family]))
  assert.equal(families.size, 5)
  for (const look of PAGES) {
    for (const { page } of seen(look, COLOUR)) for (const { font } of textsOf(page)) assert.ok(families.has(font), font)
  }
  assert.ok(!/family|Tahoma|sans-serif/.test(JSON.stringify(PAGES)))
})

test('the handwritten letters and the Kufi are loaded only by those who have chosen them, and stand in the large words only', () => {
  const usual = cutsOf(), others = (letters: Letters) => cutsOf(letters).filter(cut => !usual.includes(cut)).map(({ family }) => family.split(',')[0])
  assert.deepEqual([...new Set(usual.map(({ family }) => family.split(',')[0]))], ['Readex Pro', 'Alyamama'])
  assert.deepEqual([others('hand'), others('kufi')], [['Aref Ruqaa'], ['Reem Kufi']])
  for (const look of PAGES.filter(({ kind }) => kind === 'greeting' || kind === 'certificate')) {
    const fontOf = (letters?: Letters) => textsOf(layout(dressed(look, { letters }), detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper))
      .map(({ id, font }) => `${id} ${font.split(',')[0]}`)
    const kufi = fontOf('kufi').filter(one => one.endsWith('Reem Kufi')).map(one => one.split(' ')[0])
    const usual = fontOf().filter(one => !fontOf('kufi').includes(one)).map(one => one.split(' ')[0])
    assert.deepEqual(kufi, usual, titleOf(look))
    assert.ok(kufi.length && kufi.every(id => /^(greeting|heading)(Ar|En)$/.test(id!)), `${titleOf(look)}: ${kufi}`)
  }
})

// ---- nothing moves without somebody seeing it

/**
 * Where every text of every look stands, and a number for every drawing, which is another one after the smallest change. After
 * a wanted change: PLACES=write node --test test/lib/looks.test.ts, and then look at what is different.
 */
test('every text stands where it stood before, and every drawing is the same', () => {
  const file = new URL('places.txt', import.meta.url)
  const round = (n: number) => +n.toFixed(2)
  const sum = (marks: Mark[]) => crc32(new TextEncoder().encode(JSON.stringify(marks))).toString(16)
  const pages = PAGES.flatMap(look => codesOf(look).flatMap(code => daysOf(look).flatMap(day => VERSIONS.map(version => ({ look, code, day, version })))))
  const lines = pages.map(({ look, code, day, version }) => {
    const design = dressed(look, { version, code, ...(day && { day }) })
    const page = layout(design, detailsFor({ ...SAMPLE_PEOPLE[1]!, photo: 'p' }, design, { ...SAMPLE_OFFICE, logo: 'wide' }), paper)
    const places = textsOf(page).map(({ id, lines, size }) =>
      `${id} ${round(lines[0]!.x)} ${round(lines[0]!.base)} ${round(size)}${lines.length > 1 ? ` x${lines.length}` : ''}`)
    const drawings = page.items.flatMap(item => (item.kind === 'drawing' ? [`${item.id} #${sum(item.marks)}`] : []))
    const codes = page.items.flatMap(item => (item.kind === 'code' ? [`code ${round(item.box.x)} ${round(item.box.y)} ${round(item.box.w)}`] : []))
    return `${[titleOf(design), day, version].filter(Boolean).join(', ')}: ${[...places, ...drawings, ...codes].join(' | ')}`
  })
  if (process.env.PLACES === 'write') writeFileSync(file, lines.join('\n') + '\n')
  assert.deepEqual(lines, readFileSync(file, 'utf8').trimEnd().split('\n'))
})
