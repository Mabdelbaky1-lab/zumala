// Staff lists and photos the way offices really have them (test/files), and what the page has to make of each.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import {
  ListError, checkPeople, countOf, homeOf, mainSheet, matchPhotos, openList, openText, readColumns, readPhone,
  takePeople,
} from '../../src/lib/index.ts'
import { openZip } from '../../src/lib/zip.ts'
import { lists } from '../files/lists.ts'
import { SAMPLE_PEOPLE } from '../files/thirty.ts'

const FOLDER = new URL('../files/', import.meta.url)
const bytesOf = (name: string): Uint8Array => new Uint8Array(readFileSync(new URL(name, FOLDER)))

/** Everything that the page does with a list before it shows anybody. */
async function read(name: string, withHidden = false) {
  const list = name.endsWith('.txt') ? openText(new TextDecoder().decode(bytesOf(name))) : await openList(bytesOf(name))
  const { sheet, table, reading } = await mainSheet(list), { rows, hiddenRows, mended } = withHidden ? await sheet.read(true) : table
  const { people, leftOut } = takePeople(rows, reading), home = homeOf(people.map(({ mobile = '' }) => mobile))
  const problems = checkPeople(people, { shown: ['nameAr', 'nameEn', 'titleAr', 'titleEn', 'number', 'mobile', 'email'], home })
  return { list, sheet: sheet.name, reading, people, home, leftOut, hiddenRows, mended, problems, ...countOf(problems) }
}

test('the files are the ones that lists.ts describes', async () => {
  const parts = async (bytes: Uint8Array) => {
    const zip = openZip(bytes)
    return Promise.all(zip.names.map(async name => [name, await zip.read(name)]))
  }
  const written = await lists()
  assert.deepEqual(
    [...written.keys()].sort(),
    readdirSync(FOLDER).filter(name => /\.(xlsx?|csv)$|^(messy|garbled).*\.txt$/.test(name)).sort())
  for (const [name, bytes] of written) {
    // The packed bytes may differ from one computer to the next
    if (bytes[0] === 0x50) assert.deepEqual(await parts(bytesOf(name)), await parts(bytes), name)
    else assert.deepEqual(bytesOf(name), bytes, name)
  }
})

test('every list arrives with all of its people, and says what is the matter with it', async () => {
  const want: Record<string, [sheet: string, people: number, leftOut: number, hidden: number, mended: number, fix: number, ask: number]> = {
    'messy-64.xlsx': ['الموظفون', 64, 4, 0, 0, 11, 3],
    'messy-64.txt': ['', 64, 4, 0, 0, 12, 3],   // copied from Excel, one long number has lost its end
    'messy-64.csv': ['', 64, 4, 0, 0, 13, 3],   // and Windows-1256 has no Arabic digits, so another one is ??????????
    'three-branches.xlsx': ['الرياض', 14, 0, 0, 0, 0, 0],
    'filtered.xlsx': ['الموظفون', 23, 0, 7, 0, 0, 0],
    'windows-1256.csv': ['', 12, 0, 0, 0, 0, 0],
    'which-reading.csv': ['', 7, 0, 0, 0, 0, 0],
    'garbled.txt': ['', 10, 0, 0, 24, 1, 0],
    'garbled.xlsx': ['Sheet1', 10, 0, 0, 24, 1, 0],
    'mobiles-cut.csv': ['', 12, 0, 0, 0, 1, 0], // twelve numbers, but one cause
    'mobiles-whole.csv': ['', 12, 0, 0, 0, 0, 0],
  }
  for (const [name, expected] of Object.entries(want)) {
    const { sheet, people, leftOut, hiddenRows, mended, fix, ask } = await read(name)
    assert.deepEqual([sheet, people.length, leftOut.length, hiddenRows, mended, fix, ask], expected, name)
  }
  for (const [name, trouble] of [['before-2007.xls', 'old-excel'], ['with-password.xlsx', 'locked']] as const) {
    await assert.rejects(read(name), (error: unknown) => error instanceof ListError && error.trouble === trouble)
  }
})

test('the messy list: reasons for the rows without a person, and nothing private arrives', async () => {
  for (const name of ['messy-64.xlsx', 'messy-64.txt', 'messy-64.csv']) {
    const { reading, people, home, leftOut } = await read(name)
    assert.deepEqual(
      leftOut,
      [{ row: 44, why: 'heading-again' }, { row: 57, why: 'no-name' }, { row: 72, why: 'total' }, { row: 74, why: 'no-person' }],
      name)
    assert.deepEqual(
      reading.columns.filter(({ use }) => use === 'private').map(({ heading }) => heading),
      ['رقم الهوية', 'الراتب الاساسي'],
      name)
    const everything = JSON.stringify(people)
    assert.doesNotMatch(everything, /1000000\d{3}/, name)               // an ID number
    assert.doesNotMatch(everything, /"([5-9]|1[01])\d00"/, name)        // a salary
    assert.doesNotMatch(everything, /2021|إجازة/, name)                 // the first day at work, and why somebody is away
    // Four spellings
    assert.deepEqual(
      [0, 1, 4, 5].map(i => readPhone(people[i]!.mobile!, home).dial),
      ['+966522000101', '+966522000102', '+966522000105', '+966522000106'],
      name)
    assert.deepEqual([people[1]!.nameAr, people[14]!.nameAr, people[14]!.nameEn], ['هند الصراف', 'ماجد البنا', 'Majed Al-Banna'], name)
  }
})

test('every branch on a sheet of its own', async () => {
  const { list } = await read('three-branches.xlsx')
  const people = await Promise.all(list.sheets.map(async ({ name, read }) => {
    const { rows } = await read()
    return [name, takePeople(rows, readColumns(rows)).people.length]
  }))
  assert.deepEqual(people, [['الرياض', 14], ['جدة', 9], ['الدمام', 7]])
})

test('rows that a filter hides come in when somebody asks for them', async () => {
  const [some, all] = [await read('filtered.xlsx'), await read('filtered.xlsx', true)]
  const managers = [some, all].map(({ people }) => people.filter(({ titleAr = '' }) => titleAr.includes('مدير')).length)
  assert.deepEqual([some.people.length, some.hiddenRows, all.people.length, all.hiddenRows], [23, 7, 30, 0])
  assert.deepEqual(managers, [0, 7])
})

test('an encoding that nobody can be sure of comes with the other reading beside it', async () => {
  const { list, people } = await read('which-reading.csv')
  assert.deepEqual(people.map(({ nameAr }) => nameAr), SAMPLE_PEOPLE.slice(1, 8).map(({ nameAr }) => nameAr))
  assert.deepEqual([list.encoding, list.other?.encoding], ['iso-8859-6', 'windows-1256'])
  assert.equal((await read('windows-1256.csv')).list.other, undefined)
})

test('a garbled list is right again, and a name that lost its end gets a circle and takes nothing else with it', async () => {
  const right = (await read('mobiles-whole.csv')).people.slice(0, 10)
  for (const name of ['garbled.txt', 'garbled.xlsx']) {
    const { people, problems } = await read(name)
    assert.deepEqual(problems.map(({ code, person }) => [code, person]), [['name.lost', 'p4']], name)
    assert.deepEqual(people.toSpliced(3, 1), right.toSpliced(3, 1), name)
    assert.deepEqual({ ...people[3], nameAr: right[3]!.nameAr }, right[3], name)
  }
})

test('mobile numbers that Excel has cut are one thing to fix, and the whole list has none', async () => {
  const { problems, people } = await read('mobiles-cut.csv')
  assert.deepEqual(problems.map(({ code, person }) => [code, person]), [['phone.damaged', undefined]])
  const whole = await read('mobiles-whole.csv')
  assert.deepEqual(whole.people.map(({ nameAr }) => nameAr), people.map(({ nameAr }) => nameAr))
})

test('28 of the 30 photos are found by their names', () => {
  const files = readdirSync(new URL('photos/', FOLDER)), { found, unsure } = matchPhotos(files, SAMPLE_PEOPLE)
  assert.deepEqual([files.length, found.size, unsure.sort()], [30, 28, ['IMG_4471.jpg', 'waleed (1).jpg']])
  assert.deepEqual(['p7', 'p13', 'p15', 'p17', 'p20'].map(id => found.get(id)?.normalize()), [
    undefined, 'ندى الكحال.jpg', '0115 Hamdi.JPG', 'IMG_0117 (2).jpg', '120.jpg',
  ])
  for (const name of files) assert.deepEqual(sizeOf(bytesOf(`photos/${name}`)), name === '0125.jpg' ? [118, 148] : [400, 500], name)
})

test('and the one that the sample still misses is found by the first name alone', () => {
  assert.deepEqual([...matchPhotos(['rowena.jpg'], SAMPLE_PEOPLE).found], [['p7', 'rowena.jpg']])
  assert.deepEqual(sizeOf(bytesOf('rowena.jpg')), [480, 600])
})

/** Width and height stand behind the mark FF C0 of a JPG. */
function sizeOf(jpg: Uint8Array): [number, number] {
  const at = jpg.findIndex((byte, i) => byte === 0xff && jpg[i + 1] === 0xc0), view = new DataView(jpg.buffer)
  return [view.getUint16(at + 7), view.getUint16(at + 5)]
}
