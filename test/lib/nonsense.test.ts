// Random nonsense goes through the whole chain. Whatever a list holds, the page must not stop and no signature may be lost.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { VISITOR } from './examples/look.ts'
import { checkPage, checkPeople } from '../../src/lib/checks.ts'
import { readColumns } from '../../src/lib/columns.ts'
import { contactCard } from '../../src/lib/contact.ts'
import { layout } from '../../src/lib/layout.ts'
import { ListError } from '../../src/lib/list-error.ts'
import { mainSheet, openList, openText } from '../../src/lib/list.ts'
import { OCCASIONS } from '../../src/lib/occasions.ts'
import { takePeople } from '../../src/lib/people.ts'
import { detailsOf, FIELDS, type Person } from '../../src/lib/person.ts'
import { SAMPLE_OFFICE } from '../files/thirty.ts'
import { signatureOf } from '../../src/lib/signature.ts'
import { writeXlsx } from '../../src/lib/xlsx.ts'
import { dressed, PAGES, paper, titleOf, VERSIONS } from './kit.ts'

let seed = 7
const random = (n: number): number => (seed = (seed * 48271) % 2147483647) % n // the same numbers in every run
const SIGNS = [
  ...'اأإةهىي ءؤ ـًّ ABCabcéß 0123456789٠١٢٣ +-()/\\.,;:@"\'<>&=|{}$%#?!\n\t\r\u200B\u200E\u200F\u202A\u202E\u2066\uFEFF\u00A0\uFFFD\u0000\u2028😀𝒜漢ﷺﻻ',
]
const nonsense = (most: number): string => Array.from({ length: random(random(2) ? 12 : most) }, () => SIGNS[random(SIGNS.length)]).join('')
const isFinite = (value: unknown): boolean =>
  (typeof value === 'number' ? Number.isFinite(value) : !value || typeof value !== 'object' || Object.values(value).every(isFinite))

test('nonsense in every field: each page has a place for everything, and each signature can be sent', () => {
  for (let i = 0; i < 250; i++) {
    const person: Person = { id: 'p', ...Object.fromEntries(FIELDS.filter(() => random(3)).map(field => [field, nonsense(300)])) }
    const who = detailsOf(person, { ...SAMPLE_OFFICE, logo: 'l' })
    const kit = { ...paper, picture: (name: string) => (random(2) ? paper.picture(name) : undefined) }
    for (const look of [VISITOR, ...PAGES]) {
      const design = dressed(look, {
        version: VERSIONS[random(3)]!,
        day: OCCASIONS[random(5)]!,
        letters: ([undefined, 'hand', 'kufi'] as const)[random(3)],
        changes: Object.fromEntries(FIELDS.filter(() => !random(5)).map(field => [field, { hidden: true }])),
        texts: random(2) ? {} : { greetingAr: nonsense(200), headingEn: nonsense(200), afterAr: nonsense(300) },
      })
      const page = layout(design, who, kit), title = `${titleOf(look)}: ${JSON.stringify(person)}`
      assert.ok(isFinite(page), title)
      checkPage(page, 'p')
      if (look.kind === 'signature') assert.ok('html' in signatureOf(page, () => 'x.png'), title)
    }
    assert.ok(contactCard(who, 'ar').split('\r\n').every(line => !/[\r\n]/.test(line)), 'one detail is one line')
  }
})

test('nonsense instead of a list: it is read, or refused with a reason', async () => {
  for (let i = 0; i < 300; i++) {
    const text = Array.from(
      { length: 1 + random(6) },
      () => Array.from({ length: 1 + random(6) }, () => nonsense(40)).join('\t,;'[random(3)])).join('\n')
    if (!text.trim()) continue
    const { rows } = await openText(text + '\nx').sheets[0]!.read(), { people } = takePeople(rows, readColumns(rows))
    assert.ok(Array.isArray(checkPeople(people, { shown: [...FIELDS] })))
  }
})

test('an Excel file with one damaged byte is read or refused with a reason, wherever that byte is', async () => {
  const good = await writeXlsx([['Name', 'Mobile'], ['Huda Al-Warraq', '0522000981'], ['خالد الحداد', '0522000982']])
  const seen = new Set<string>()
  for (let i = 0; i < good.length; i++) {
    const bytes = good.slice()
    bytes[i]! ^= 1 + random(255)
    const why = (error: unknown) => (error instanceof ListError ? error.trouble : `byte ${i}: ${error}`)
    seen.add(await openList(bytes).then(mainSheet).then(() => 'read', why))
  }
  const reasons = ['read', 'broken', 'locked', 'big', 'empty', 'not-a-list', 'no-names']
  assert.deepEqual([...seen].filter(said => !reasons.includes(said)), [])
  for (const said of ['read', 'broken', 'locked']) assert.ok(seen.has(said), said)
})
