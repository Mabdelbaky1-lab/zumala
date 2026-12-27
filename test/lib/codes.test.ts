// The QR code on the back of a card: what it holds, that it can be read back from every back, and that its squares are large enough for
// print. test/browser/codes.mjs reads the same codes from the finished picture.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkPage } from '../../src/lib/checks.ts'
import { contactInCode } from '../../src/lib/contact.ts'
import type { Format, QrCode } from '../../src/lib/design.ts'
import { pagesOf } from '../../src/lib/handover.ts'
import { LOOKS } from '../../src/lib/looks.ts'
import { FINEST, type CodeItem, type Page } from '../../src/lib/page.ts'
import { detailsOf, type Office, type Person, type Version } from '../../src/lib/person.ts'
import { designsOf, START, type Settings } from '../../src/lib/settings.ts'
import { shortName } from '../../src/lib/text.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { paper, textsOf, VERSIONS } from './kit.ts'
import { readCode } from './read-code.ts'

const OFFICE: Office = { ...SAMPLE_OFFICE, logo: '' }, HUDA = SAMPLE_PEOPLE[1]!
/** With everything that a contact can hold, and all of it long. */
const LONGEST: Person = {
  id: 'long',
  nameAr: 'عبد الرحمن بن عبد العزيز بن محمد المثال مبارك',
  nameEn: 'Abdulrahman bin Abdulaziz Al-Mithal Mubarak-Harrington',
  titleAr: 'مساعد المدير العام لشؤون التخطيط والتطوير والعلاقات الدولية',
  titleEn: 'Assistant Director General for Planning, Development and International Relations',
  mobile: '+966 00 555 0199',
  phone: '+966 00 123 4567 ext 1234',
  email: 'abdulrahman.bin.abdulaziz@international.example.com',
}

type Card = { look: string; format: Format; version?: Version; code?: QrCode }
/** Every back that an office can choose. */
const BACKS: Card[] = LOOKS.card.flatMap(({ id }) => (['upright', 'wide'] as const).map(format => ({ look: id, format })))
const titleOf = ({ look, format, version, code }: Card): string => [look, format, version, code].filter(Boolean).join(' ')
function backOf(card: Card, person: Person = HUDA, office = OFFICE, more: Partial<Settings> = {}): Page {
  const designs = designsOf({ ...START, ...more, card }, office, SAMPLE_PEOPLE, '2026-12-24')
  return pagesOf(person, { designs, office, kit: paper }).find(({ design }) => design.part === 'back')!.page
}
const codeOn = (page: Page): CodeItem | undefined => page.items.find(item => item.kind === 'code')
const read = (page: Page): string | undefined => readCode(codeOn(page)?.cells ?? [])
const linesIn = (contact = ''): string[] => contact.split('\n')

test('the web address of the office is read back from every back, in every language, and is the same for everybody', () => {
  for (const back of BACKS) for (const version of VERSIONS) {
    const page = backOf({ ...back, version, code: 'web' }), title = titleOf({ ...back, version })
    assert.equal(read(page), 'https://example.com', title)
    assert.deepEqual(page, backOf({ ...back, version, code: 'web' }, SAMPLE_PEOPLE[8]), title)
  }
})

test('the contact of everybody is read back from every back, and no square is too fine for print', () => {
  const everybody = VERSIONS.flatMap(version => [...SAMPLE_PEOPLE, ...(version === 'ar' ? [] : [LONGEST])].map(person => ({ version, person })))
  for (const back of BACKS) for (const { version, person } of everybody) {
    const card = { ...back, version, code: 'contact' } as const, page = backOf(card, person), title = `${titleOf(card)}: ${person.nameEn}`
    assert.equal(read(page), contactInCode(detailsOf(person, OFFICE), version === 'ar' ? 'ar' : 'en'), title)
    assert.ok(codeOn(page)!.step >= FINEST, `${title}: ${codeOn(page)!.step} mm`)
    assert.ok(!checkPage(page, person.id).some(({ code }) => code === 'code.small'), title)
  }
})

test('a code with one row of squares painted over is not read, so the two tests before this one prove something', () => {
  for (const code of ['web', 'contact'] as const) {
    const { cells } = codeOn(backOf({ look: 'weave', format: 'upright', code }))!
    assert.ok(readCode(cells))
    for (const colour of [true, false]) for (const r of cells.keys())
      assert.equal(readCode(cells.map((row, i) => (i === r ? row.map(() => colour) : row))), undefined, `${code}, row ${r}`)
  }
})

test('a contact holds all that a phone can keep, in the language of the card', () => {
  const contact = (version: Version, person = HUDA) => linesIn(read(backOf({ look: 'axis', format: 'wide', version, code: 'contact' }, person)))
  const rest = ['TEL;TYPE=CELL:+966001234518', 'TEL;TYPE=WORK:+966001234500', 'EMAIL:huda@example.com', 'URL:https://example.com', 'END:VCARD']
  const person = { ...HUDA, phone: '+966 00 123 4500' }
  const english = ['BEGIN:VCARD', 'VERSION:3.0', 'N:Al-Warraq;Huda', 'FN:Huda Al-Warraq', 'ORG:Ghaima Shades', `TITLE:${HUDA.titleEn}`, ...rest]
  assert.deepEqual(contact('both', person), english)
  assert.deepEqual(contact('en', person), english)
  assert.deepEqual(contact('ar', person), [
    'BEGIN:VCARD', 'VERSION:3.0', 'N:الوراق;هدى', 'FN:هدى الوراق', 'ORG:غيمة للمظلات', `TITLE:${HUDA.titleAr}`, ...rest,
  ])
  assert.ok(contact('both', { ...HUDA, short: { nameEn: 'H. Al-Warraq' } }).includes('FN:H. Al-Warraq'), 'the name that stands on the front')
  assert.ok(contact('both', SAMPLE_PEOPLE[1 + 7]).includes('FN:Shafiq Mondal'), 'somebody without an Arabic name')
})

test('the mobile number stays out when the signature does not show it', () => {
  const card: Card = { look: 'letter', format: 'wide', code: 'contact' }, office = { ...OFFICE, officePhone: '' }
  const without = { changes: { 'signature.weave': { mobile: { hidden: true } } } }
  const numbers = (more?: Partial<Settings>) => linesIn(read(backOf(card, HUDA, office, more))).filter(line => line.startsWith('TEL'))
  assert.deepEqual([numbers(), numbers(without)], [['TEL;TYPE=CELL:+966001234518'], []])
})

test('an address that somebody typed with its beginning keeps it', () => {
  const card: Card = { look: 'weave', format: 'wide' }
  for (const [typed, web] of [
    ['www.example.com', 'https://www.example.com'], [' https://example.com/ar ', 'https://example.com/ar'], ['http://example.com', 'http://example.com'],
  ] as const) {
    assert.equal(read(backOf({ ...card, code: 'web' }, HUDA, { ...OFFICE, web: typed })), web)
    assert.ok(linesIn(read(backOf({ ...card, code: 'contact' }, HUDA, { ...OFFICE, web: typed }))).includes(`URL:${web}`), typed)
  }
})

test('without an address, or without a name, the back is the one without a code, and never half empty', () => {
  const { web: _web, ...noWeb } = OFFICE
  for (const back of BACKS) for (const version of VERSIONS) {
    const card = { ...back, version }, title = titleOf(card), plain = backOf(card)
    assert.equal(codeOn(plain), undefined, title)
    assert.ok(textsOf(plain).length >= 5, title)
    assert.deepEqual(backOf({ ...card, code: 'web' }, HUDA, noWeb), backOf(card, HUDA, noWeb), title)
    assert.deepEqual(backOf({ ...card, code: 'contact' }, { id: 'nobody', number: '0140' }), plain, title)
  }
})

test('a contact that asks for finer squares than a printer can show is said', () => {
  const page = backOf({ look: 'letter', format: 'upright', code: 'contact' }, { ...LONGEST, titleEn: 'Assistant '.repeat(28) })
  assert.ok(codeOn(page)!.step < FINEST)
  assert.deepEqual(checkPage(page).map(({ code, field, sure }) => ({ code, field, sure })), [{ code: 'code.small', field: 'card', sure: false }])
})

test('a contact in Arabic that is too fine for print is fine again with the shorter form of the name that is offered', () => {
  const card: Card = { look: 'weave', format: 'upright', version: 'ar', code: 'contact' }
  assert.ok(codeOn(backOf(card, LONGEST))!.step < FINEST)
  assert.ok(codeOn(backOf(card, { ...LONGEST, short: { nameAr: shortName(LONGEST.nameAr!) } }))!.step >= FINEST)
})
