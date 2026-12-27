// A file from version 1.0 has to open for ever, and to give the same pages. test/files/saved-by-1.0.zumala was made by hand in the page as
// it went public on 27 December 2026, and saved with its own button: test/files/README.md says what was set in it.
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pagesOf } from '../../src/lib/handover.ts'
import type { Kit } from '../../src/lib/layout.ts'
import { ListError } from '../../src/lib/list-error.ts'
import type { Item, Page } from '../../src/lib/page.ts'
import type { Person } from '../../src/lib/person.ts'
import { openProject } from '../../src/lib/project.ts'
import { designsOf, type Settings } from '../../src/lib/settings.ts'
import { lookMarks, newSince } from '../../src/lib/staff.ts'
import { withoutMarks } from '../../src/lib/text.ts'
import { crc32, openZip, ZipWriter } from '../../src/lib/zip.ts'
import { paper } from './kit.ts'

const SAVED = new Uint8Array(readFileSync(new URL('../files/saved-by-1.0.zumala', import.meta.url)))
const DAY = '2026-12-24'
const { project, pictures } = await openProject(SAVED), { people, office, settings, given } = project
/** Every photo has the size of a photo and the logo that of a logo, and both stand where they were put in the page. */
const kit: Kit = { ...paper, picture: name => ({ ...(name === office.logo ? { w: 400, h: 100 } : { w: 480, h: 600 }), ...pictures.get(name) }) }

// ---- a page as lines that somebody can read: each part with its place, and each text letter by letter

const round = (n: number): number => +n.toFixed(2)
const at = ({ x, y, w, h }: Item['box']): string => [x, y, w, h].map(round).join(' ')
function said(item: Item): string {
  switch (item.kind) {
    case 'text': return [
      item.font.split(',')[0], item.weight, round(item.size), item.color, item.fit === 'as designed' ? '' : item.fit,
      ...item.lines.map(({ text, x, base }) => `«${withoutMarks(text)}» ${round(x)} ${round(base)}`),
    ].filter(Boolean).join(' ')
    case 'shape': return `${at(item.box)} ${item.fill} ${item.to ?? ''} ${round(item.radius)}`
    case 'image': return `${at(item.box)} ${item.ink ?? ''} ${round(item.radius)} shows ${at(item.crop)}`
    case 'drawing': return `${at(item.box)} #${crc32(new TextEncoder().encode(JSON.stringify(item.marks))).toString(16)}`
    case 'code': return `${at(item.box)} ${item.cells.length} ${round(item.step)}`
  }
}
const linesOf = ({ w, h, items }: Page): string =>
  [`${w} x ${h}`, ...items.map(item => `  ${item.id} ${said(item).replace(/ {2,}/g, ' ')}`)].join('\n')

/** The looks that 1.0 had. The office has chosen one of each kind, and its changes on another one wait there until it comes back. */
const LOOKS = {
  signature: ['weave', 'axis', 'letter'], card: ['weave', 'axis', 'letter'], greeting: ['cloth', 'picture', 'scene', 'words'],
  certificate: ['weave', 'axis'],
} as const
const KINDS = Object.keys(LOOKS) as (keyof typeof LOOKS)[]
const wearing = (looks: Partial<Record<keyof typeof LOOKS, string>>): Settings =>
  KINDS.reduce((now, kind) => ({ ...now, [kind]: { ...now[kind], look: looks[kind] ?? now[kind].look } }), settings)

/** Every page of these people: "p2 card.axis.front" → what stands on it. */
function pagesIn(settings: Settings, people: Person[], of: readonly string[] = KINDS): [string, string][] {
  const designs = designsOf(settings, office, project.people, DAY).filter(({ kind }) => of.includes(kind))
  return people.flatMap(person => pagesOf(person, { designs, office, kit }).map(({ design: { kind, id, part }, page }): [string, string] =>
    [`${person.id} ${[kind, id, part].filter(Boolean).join('.')}`, linesOf(page)]))
}
const FEW = people.filter(({ id, version, short }) => version || short || id === 'p3')

function everyPage(): Map<string, string> {
  const others = KINDS.flatMap(kind => LOOKS[kind].filter(look => look !== settings[kind].look)
    .flatMap(look => pagesIn(wearing({ [kind]: look }), FEW, [kind])))
  return new Map([...pagesIn(settings, people), ...others])
}

// ---- what has to stay

/**
 * saved-by-1.0.txt was written by the code that was public on the evening of that day. It is never written again for a new version: when
 * a page differs, the new version has changed the work of somebody who saved it. (SAVED=write writes it.)
 */
test('every page of a file from 1.0 is the same, letter by letter', () => {
  const file = new URL('../files/saved-by-1.0.txt', import.meta.url), now = everyPage()
  if (process.env.SAVED === 'write') writeFileSync(file, [...now].map(([name, lines]) => `${name}, ${lines}\n`).join(''))
  // Other pages may come, such as another size of the greeting. Those that were there stay.
  const then = readFileSync(file, 'utf8').trimEnd().split(/\n(?=\S)/).map(page => [page.split(', ', 1)[0]!, page] as const)
  assert.ok(then.length > 200, `${then.length} pages`)
  for (const [name, page] of then) assert.deepEqual(`${name}, ${now.get(name)}`.split('\n'), page.split('\n'), name)
})

test('a file from 1.0 opens with everything that was in it', () => {
  assert.deepEqual([people.length, pictures.size, project.sample], [31, 30, true])
  assert.deepEqual(pictures.get(people[1]!.photo!)!.zoom, 1.3)
  const { texts, changes, ...chosen } = settings
  assert.deepEqual(chosen, {
    colour: '#8a3b2b', second: '#e3a51d', plate: true, nameInLogo: true,
    signature: { look: 'axis', version: 'en' }, card: { look: 'axis', exact: true },
    greeting: {
      look: 'words', version: 'ar', shape: 'upright', day: 'fitr', dates: { fitr: '2027-03-10' }, dayColours: true, letters: 'hand',
    },
    certificate: {
      look: 'axis', version: 'en', kind: 'finished', date: '2027-01-05', signer: 'p2', people: ['p2', 'p4', 'p29'], letters: 'hand',
      facts: {
        ar: { reason: 'افتتاح الفرع الجديد', course: 'السلامة عند العمل على ارتفاع', place: 'الرياض', hours: '16' },
        en: { reason: 'the opening of the new branch', course: 'Working safely at height', place: 'Riyadh', hours: '16' },
      },
    },
  })
  assert.deepEqual(Object.keys(texts).sort(), ['card', 'greeting.fitr'])
  assert.deepEqual(Object.keys(changes).sort(), [
    'card.axis.front', 'card.weave.back', 'card.weave.front', 'certificate.axis', 'greeting.cloth', 'greeting.words', 'signature.axis',
  ])
})

test('what went out with 1.0 is still known as given, so nobody gets the same piece a second time', () => {
  const designs = designsOf(settings, office, people, DAY)
  assert.deepEqual(newSince({ people, office, designs }, given!), { signature: [], card: [], greeting: [] })
  assert.deepEqual(lookMarks(designs, office), Object.fromEntries(Object.entries(given!).map(([piece, { look }]) => [piece, look])))
})

test('a file of a newer form is refused, and the same file with the old number is not', async () => {
  const zip = openZip(SAVED), raw = JSON.parse(new TextDecoder().decode(await zip.read('project.json')))
  const withFormat = async (format: number) => {
    const copy = new ZipWriter()
    await copy.add({ name: 'project.json', data: JSON.stringify({ ...raw, format }) })
    return openProject(new Uint8Array(await copy.finish().arrayBuffer()))
  }
  assert.equal(raw.format, 1)
  assert.deepEqual((await withFormat(1)).project, project)
  await assert.rejects(withFormat(2), (error: ListError) => error.trouble === 'newer')
})
