// What a download holds: at the first time, with a new colleague, for another occasion, and with certificates that are not finished.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Doc } from '../../../src/app/contract.ts'
import { contentsOf, firstTicks, foldersFor, freshOf, projectAfter, type Fresh } from '../../../src/app/desk/contents.ts'
import { designsOf, givenNow, openProject, piecesIn, type Contents, type Job, type Settings } from '../../../src/lib/index.ts'
import { SAMPLE } from '../sample.ts'

const DAY = '2026-12-24', staff = { parts: { script: '', style: '', notice: '' }, fonts: [] }, save = async (): Promise<Blob> => new Blob()
const jobOf = ({ people, office, settings }: Doc) => ({ people, office, designs: designsOf(settings, office, people, DAY) })
const on = (doc: Doc, fresh?: Fresh): string[] => Object.entries(firstTicks(doc, fresh)).filter(([, is]) => is === true).map(([name]) => name)
const make = (doc: Doc, fresh?: Fresh, more = {}): Contents => contentsOf({ ...firstTicks(doc, fresh), ...more }, doc, fresh, staff, save)
const after = (doc: Doc, contents: Contents): Doc => ({ ...doc, given: givenNow(jobOf(doc), piecesIn(contents), doc.given, DAY) })
const withSettings = (doc: Doc, next: Partial<Settings>): Doc => ({ ...doc, settings: { ...doc.settings, ...next } })
const AMAL = { id: 'p900', nameEn: 'Amal Al-Zajjaj', nameAr: 'أمل الزجاج', number: '0131' }

test('the first download offers what most offices need, and asks nothing about new things', () => {
  assert.deepEqual(on(SAMPLE), ['page', 'cards', 'greetings', 'project'])
  assert.equal(firstTicks(SAMPLE).ask, 'reem@example.com', 'questions go to the person for human resources')
  assert.equal(firstTicks({ ...SAMPLE, people: SAMPLE.people.slice(0, 2) }).ask, '', 'or to nobody')
  const { page, cards, greetings, folders, project } = make(SAMPLE)
  assert.deepEqual([page?.mobiles, page?.until, cards, greetings, folders], [false, '2027-03-09', { exact: undefined }, { shape: 'square' }, undefined])
  assert.equal(project, save)
})

test('after it only what is new is offered: one new colleague, one new job title', () => {
  const first = after(SAMPLE, make(SAMPLE)), [waleed, huda, ...others] = first.people
  const doc = { ...first, people: [waleed!, { ...huda!, titleEn: 'Director of Operations' }, ...others, AMAL] }
  const fresh = freshOf(jobOf(doc), doc.given)!
  assert.deepEqual(fresh, { signature: ['p2', 'p900'], card: ['p2', 'p900'], greeting: ['p2', 'p900'] })
  assert.deepEqual(on(doc, fresh), ['page', 'cards', 'greetings', 'project', 'onlyNew'])
  const contents = make(doc, fresh, { folders: true })
  assert.deepEqual([contents.cards?.only, contents.greetings?.only, contents.folders?.only], [['p2', 'p900'], ['p2', 'p900'], ['p2', 'p900']])
  const all = make(doc, fresh, { onlyNew: false, folders: true })
  assert.deepEqual([all.cards?.only, all.greetings?.only, all.folders?.only], [undefined, undefined, undefined])
})

test('the list of another company begins as if nothing had gone out, and its file knows nobody of the old one', async () => {
  const first = after(SAMPLE, make(SAMPLE)), doc = { ...first, people: [AMAL] }
  assert.equal(freshOf(jobOf(doc), doc.given), undefined)
  const saved = await openProject(new Uint8Array(await (await projectAfter(doc, new Map(), jobOf(doc) as Job, ['card'])).arrayBuffer()))
  assert.deepEqual(Object.entries(saved.project.given!).map(([piece, { people }]) => [piece, ...people.map(({ id }) => id)]), [['card', 'p900']])
})

test('another occasion is new for everybody, and nobody prints a card for it', () => {
  const first = after(SAMPLE, make(SAMPLE)), doc = withSettings(first, { greeting: { ...first.settings.greeting, day: 'fitr' } })
  const fresh = freshOf(jobOf(doc), doc.given)!
  assert.deepEqual([fresh.card.length, fresh.signature.length, fresh.greeting.length], [0, 0, 30])
  assert.deepEqual(on(doc, fresh), ['page', 'greetings', 'project', 'onlyNew'])
  assert.equal(foldersFor(fresh).length, 30)
})

test('whoever took only the greetings still finds the missing cards at the next time', () => {
  const doc = after(SAMPLE, make(SAMPLE, undefined, { page: false, cards: false }))
  const later = { ...doc, people: [...doc.people, AMAL] }, fresh = freshOf(jobOf(later), later.given)!
  assert.equal(fresh.card.length, 31, 'no card has ever gone out')
  assert.deepEqual(fresh.greeting, ['p900'])
})

test('a certificate waits for the name of the course, and nothing else waits for the certificate', () => {
  const { certificate } = SAMPLE.settings, some = { ...certificate, people: ['p2', 'p4'] }
  assert.ok(on(withSettings(SAMPLE, { certificate: some })).includes('certificates'), 'thanks need no name')
  const course = { ...some, kind: 'attended' as const }
  assert.deepEqual(on(withSettings(SAMPLE, { certificate: course })), ['page', 'cards', 'greetings', 'project'])
  const named = { ...course, facts: { ar: {}, en: { course: 'Working safely at height' } } }
  assert.equal(make(withSettings(SAMPLE, { certificate: named })).certificates, true)
  assert.ok(!on(withSettings(SAMPLE, { certificate: { ...some, people: ['p999'] } })).includes('certificates'), 'who has left gets none')
})
