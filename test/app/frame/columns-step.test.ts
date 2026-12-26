// What becomes of a column when somebody says what it is, and what the page says about lists as real offices have them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chosenAs, comingOf, KINDS, labelOf, takenAt, type Coming } from '../../../src/app/frame/columns-step.ts'
import { apart, sharing } from '../../../src/app/frame/two-in-one.ts'
import { mainSheet, openList, openText, writeXlsx, type Person } from '../../../src/lib/index.ts'
import { CHAT, OFFICES } from './offices.ts'

async function coming(rows: string[][] | string): Promise<Coming> {
  const list = typeof rows === 'string' ? openText(rows) : await openList(await writeXlsx(rows))
  return comingOf({ sheets: list.sheets, hidden: false, ...await mainSheet(list) })
}
const HEAD = ['No', 'الاسم', 'Name', 'Mobile', 'Notes']
const two = [
  HEAD,
  ['0101', 'هدى الوراق', 'Huda Al-Warraq', '0522000101', 'x'],
  ['0102', 'ماجد الخياط', 'Majed Al-Khayyat', '0522000102', 'y'],
]

test('above a column stands its kind, with the language that its cells are in', async () => {
  const { reading } = await coming(two)
  assert.deepEqual(reading.columns.map(labelOf), ['number', 'nameAr', 'nameEn', 'mobile', 'skip'])
  const mixed = await coming([['Name', 'Mobile'], ['هدى الوراق', '0522000101'], ['Majed Al-Khayyat', '0522000102']])
  assert.equal(labelOf(mixed.reading.columns[0]!), 'name')
})

test('a kind that another column has goes from there to here, but a name can stand there once in each language', async () => {
  const { reading } = await coming(two)
  assert.equal(takenAt(reading, 'mobile', 4), 3)
  assert.equal(takenAt(reading, 'name', 1), undefined, 'the other name is the English one')
  assert.equal(takenAt(reading, 'skip', 0), undefined, 'any number of columns can be left out')
  const next = chosenAs(reading, 4, 'mobile')
  assert.deepEqual(next.columns.map(({ use }) => use).slice(3), ['skip', 'mobile'])
  assert.deepEqual(chosenAs(reading, 0, 'name').columns.map(({ use }) => use).slice(0, 2), ['name', 'skip'], 'numbers have no language')
  assert.deepEqual(reading.columns.map(labelOf)[3], 'mobile', 'the old reading is still what it was')
  assert.equal(KINDS.length, 14)
  for (const kind of KINDS) assert.notEqual(chosenAs(reading, 2, kind).columns[2]!.because, 'content', 'who has chosen is not asked again')
})

test('a clinic with a logo, merged departments and Arabic digits: everybody is there', async () => {
  const { taken, headingRow } = await coming(OFFICES.clinic)
  assert.deepEqual([taken.people.length, taken.leftOut.length, headingRow], [5, 0, 5])
})

test('a list out of the pay program: the bank account and the salary never arrive, and the total is named', async () => {
  const { taken, reading } = await coming(OFFICES.payroll)
  assert.deepEqual(reading.columns.map(({ use }) => use), ['number', 'name', 'title', 'private', 'mobile', 'private'])
  assert.doesNotMatch(JSON.stringify(taken.people), /SA00|9000/)
  assert.deepEqual([taken.people.length, taken.leftOut], [4, [{ row: 6, why: 'total' }]])
})

test('a school with a name in four columns and empty rows: one name each, and no ID number', async () => {
  const { taken } = await coming(OFFICES.school)
  assert.deepEqual(taken.people.map(({ nameAr }) => nameAr), ['هدى صالح ناصر الوراق', 'ماجد علي الخياط', 'ريم سعد فهد السرحان'])
  assert.deepEqual(taken.leftOut, [{ row: 9, why: 'total' }])
  assert.doesNotMatch(JSON.stringify(taken.people), /10000005/)
})

test('names out of a chat: both columns are only known from what is in them, so the page asks', async () => {
  const { taken, reading } = await coming(CHAT)
  assert.deepEqual(reading.columns.map(({ because }) => because), ['content', 'content'])
  assert.deepEqual([taken.people.length, taken.people[0]!.nameAr], [4, 'هدى الوراق'])
})

test('two people in one cell are noticed, and get a row each when somebody says so', async () => {
  const given = await coming(OFFICES.workshop)
  assert.deepEqual(sharing(given.taken.people).map(({ id }) => id), ['p1'])
  assert.equal(given.taken.people.length, 4, 'nothing happens by itself')
  const { people } = comingOf({ ...given, apart: true }).taken
  assert.deepEqual(people.map(({ id }) => id), ['p1', 'p2', 'p3', 'p4', 'p5'])
  assert.deepEqual(people.slice(0, 2), [
    { id: 'p1', nameEn: 'Huda Al-Warraq', titleEn: 'Front desk', phone: '0522000301' },
    { id: 'p2', nameEn: 'Majed Al-Khayyat', titleEn: 'Front desk', phone: '0522000302' },
  ])
  assert.deepEqual(sharing(people), [])
})

test('a sign in a name, or one name in two languages, does not make two people of it', () => {
  const one = (nameEn: string, more: Partial<Person> = {}): Person => ({ id: 'p1', nameEn, ...more })
  for (const name of ['A/Rahman Al-Warraq', 'Huda Al-Warraq (HR/Admin)', 'Huda / HR', 'هدى الوراق / Huda Al-Warraq']) {
    assert.deepEqual(sharing([one(name)]), [], name)
  }
  const [huda, majed] = apart([one('Huda Al-Warraq & Majed Al-Khayyat', { number: '0101', email: 'desk@example.com', deptEn: 'Sales' })])
  assert.deepEqual(huda, { id: 'p1', nameEn: 'Huda Al-Warraq', number: '0101', email: 'desk@example.com', deptEn: 'Sales' })
  assert.deepEqual(majed, { id: 'p2', nameEn: 'Majed Al-Khayyat', deptEn: 'Sales' }, 'a number belongs to one person')
})
