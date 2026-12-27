// The one ZIP for everybody, as far as it needs no browser: the numbers of its folders, and the files that hold no picture.
// test/browser/folders.mjs opens the whole one.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readColumns } from '../../src/lib/columns.ts'
import type { Job } from '../../src/lib/handover.ts'
import { mainSheet, openList } from '../../src/lib/list.ts'
import { packageZip, piecesIn, sizesOf, type Contents } from '../../src/lib/package.ts'
import { takePeople } from '../../src/lib/people.ts'
import { FIELDS, type Person } from '../../src/lib/person.ts'
import { posterSize } from '../../src/lib/poster.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { designsOf, START } from '../../src/lib/settings.ts'
import type { Lang } from '../../src/lib/text.ts'
import { openZip } from '../../src/lib/zip.ts'
import { paper } from './kit.ts'

const job = (language: Lang, people = SAMPLE_PEOPLE): Job => ({
  people,
  office: SAMPLE_OFFICE,
  designs: designsOf(START, SAMPLE_OFFICE, people, '2026-12-24'),
  pictures: new Map(),
  kit: paper,
  language,
})
const NEXT_TIME: Contents = { project: async () => new Blob(['everything']), contacts: true, list: true }
const opened = async (blob: Blob) => openZip(new Uint8Array(await blob.arrayBuffer()))
/** The file in a download that holds nothing else. */
const only = async (job: Job, contents: Contents): Promise<Uint8Array> => {
  const { names, read } = await opened(await packageZip(job, contents))
  assert.equal(names.length, 1)
  return (await read(names[0]!))!
}

test('three entries share the folder for next time, and alone it has the number 1', async () => {
  assert.deepEqual((await opened(await packageZip(job('en'), NEXT_TIME))).names, [
    '1 For next time/Ghaima Shades.zumala', '1 For next time/Contacts.vcf', '1 For next time/Staff list.xlsx',
  ])
  assert.deepEqual((await opened(await packageZip(job('ar'), NEXT_TIME))).names, [
    '1 للمرة القادمة/غيمة للمظلات.zumala', '1 للمرة القادمة/جهات الاتصال.vcf', '1 للمرة القادمة/قائمة الموظفين.xlsx',
  ])
  assert.deepEqual((await opened(await packageZip(job('en'), { list: true }))).names, ['1 For next time/Staff list.xlsx'])
})

test('a screen is told which entry comes next, so it can say what is finished and what still waits', async () => {
  const begun: string[] = []
  await packageZip(job('en'), { list: true, project: async () => new Blob([begun.join()]) }, entry => { begun.push(entry) })
  assert.deepEqual(begun, ['project', 'list'], 'in the order of the ZIP')
})

test('the corrected list has headings in both languages, and is read back as the same people', async () => {
  // Two people with one number would be a question
  const people = SAMPLE_PEOPLE.filter(({ number }) => number !== '0118').map((person, i): Person => ({ ...person, id: `p${i + 1}` }))
  for (const language of ['ar', 'en'] as const) {
    const { sheet, reading } = await mainSheet(await openList(await only(job(language, people), { list: true })))
    const { rows } = await sheet.read()
    assert.ok(rows[0]!.includes('الجوال Mobile') && rows[0]!.includes('الاسم بالعربية Name in Arabic'), rows[0]!.join(' | '))
    assert.ok(reading.columns.every(({ because }) => because === 'heading'), 'every heading is understood')
    assert.deepEqual(
      takePeople(rows, readColumns(rows)).people.map(person => FIELDS.map(field => person[field])),
      people.map(person => FIELDS.map(field => person[field])),
      language)
  }
})

test('the contacts hold everybody', async () => {
  const text = new TextDecoder().decode(await only(job('en'), { contacts: true }))
  assert.equal(text.match(/^BEGIN:VCARD\r$/gm)!.length, SAMPLE_PEOPLE.length)
})

test('how large they will be is known before', async () => {
  const sizes = await sizesOf(job('ar'), NEXT_TIME), zip = await opened(await packageZip(job('ar'), NEXT_TIME))
  assert.deepEqual(Object.keys(sizes), ['project', 'contacts', 'list'])
  assert.deepEqual(Object.values(sizes), await Promise.all(zip.names.map(async name => (await zip.read(name))!.length)))
})

test('the size of the poster is known without a poster, and grows with the team', () => {
  const crowd = (n: number) => Array.from({ length: n }, (_, i) => ({ nameEn: `Huda ${i}` }))
  for (const [n, chrome, safari] of [
    [3, 179, 110], [30, 858, 614], [47, 1322, 962], [48, 1793, 1342], [75, 2959, 2126], [76, 3272, 2389], [115, 4557, 3412],
    [200, 9536, 6763], [500, 23846, 16892],
  ] as const) {
    for (const [kb, packed] of [[chrome, false], [safari, true]] as const) {
      const size = posterSize(crowd(n), packed)
      assert.ok(Math.abs(size / 1000 / kb - 1) < 0.05, `${n}, ${packed}: ${size}`)
    }
  }
})

test('there is no file of certificates when nobody of these people was ticked', async () => {
  const designs = designsOf({ ...START, certificate: { ...START.certificate, people: ['p2'] } }, SAMPLE_OFFICE, SAMPLE_PEOPLE)
  const others = { ...job('en', SAMPLE_PEOPLE.filter(({ id }) => id !== 'p2')), designs }, contents = { certificates: true, list: true }
  assert.deepEqual((await opened(await packageZip(others, contents))).names, ['1 For next time/Staff list.xlsx'])
  assert.deepEqual(Object.keys(await sizesOf(others, contents)), ['list'])
})

test('what a download brings to everybody', () => {
  const page = {} as NonNullable<Contents['page']>
  const downloads: Contents[] = [
    { page },
    { cards: {} },
    { greetings: {} },
    { page, cards: {}, greetings: {} },
    { folders: {} },
    { certificates: true, poster: true, contacts: true, list: true },
  ]
  assert.deepEqual(downloads.map(piecesIn), [
    ['signature', 'greeting'], ['card'], ['greeting'], ['signature', 'card', 'greeting'], ['signature', 'card', 'greeting'], [],
  ])
})
