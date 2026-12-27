// The store: what is kept, what Undo brings back, and what is worked out again after a change. Without a page, with a ruler of paper.
import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import type { Doc, Store, View } from '../../src/app/contract.ts'
import { createStore, FIRST_VIEW, hasOwn, ownOf, paperOf, SAMPLE as TWO } from '../../src/app/store.ts'
import {
  changeParts, givenNow, ListError, newSince, openProject, pause, saveProject, START, toFix, type Both, type Kit, type Page,
  type Person, type Pictures, type Project, type Settings,
} from '../../src/lib/index.ts'
import { SAMPLE_FIRST, SAMPLE_OFFICE } from '../files/thirty.ts'
import { paper } from '../lib/kit.ts'
import { SAMPLE } from './sample.ts'

const MORNING = Date.UTC(2026, 11, 24, 6)
mock.timers.enable({ apis: ['Date'], now: MORNING })
const later = (ms = 2000): void => mock.timers.tick(ms)

const OWN: Doc = {
  people: [{ id: 'p1', nameEn: 'Dana Al-Sabbagh' }, { id: 'p2', nameEn: 'Tomas Reyes' }, { id: 'p3', nameEn: 'Mona Bakri' }],
  office: { officeEn: 'Ghaima Shades' }, settings: START, sample: false,
}
/** The same as it stands in a saved file, where only our sample office has a mark. */
const OWN_FILE: Project = { people: OWN.people, office: OWN.office, settings: OWN.settings }
function opened(doc: Doc = SAMPLE, kit: Kit = paper, tell?: (said: Both) => void): Store {
  mock.timers.setTime(MORNING)
  return createStore({ doc, view: { lang: 'en', ...FIRST_VIEW, person: SAMPLE_FIRST }, pictures: new Map() }, kit, tell)
}
const named = ({ doc }: Store, id: string): Person => doc.people.find(person => person.id === id)!
const withPerson = ({ doc }: Store, id: string, more: Partial<Person>): Person[] =>
  doc.people.map(person => (person.id === id ? { ...person, ...more } : person))
const pagesOf = (store: Store, id: string): Page[] => store.pages(named(store, id)).map(({ page }) => page)
/** Until the store has worked out what has to be worked out. */
const settled = async (): Promise<void> => { for (let i = 0; i < 100; i++) await pause() }
const fixes = (store: Store): number => toFix(store.problems()).length
/** What is remarked about single people, not the questions about the whole list. */
const remarks = (store: Store): string[] => store.problems().flatMap(({ person, code }) => (person ? [`${person} ${code}`] : []))

test('a change, a step back and a step forward', () => {
  const store = opened(), seen: string[] = []
  store.on('doc', () => seen.push(`${named(store, 'p12').mobile}, ${store.doc.office.officeEn}`))
  assert.equal(store.undo(), false)

  store.change({ people: withPerson(store, 'p12', { mobile: '+966 00 123 4560' }) })
  later()
  store.change({ office: { ...store.doc.office, officeEn: 'Ghaima' } })
  assert.equal(store.undo(), true)
  assert.equal(store.undo(), true)
  assert.deepEqual(store.doc, SAMPLE)
  assert.equal(store.undo(), false)
  assert.equal(store.redo(), true)
  assert.deepEqual(seen, [
    '+966 00 123 4560, Ghaima Shades', '+966 00 123 4560, Ghaima', '+966 00 123 4560, Ghaima Shades', '+966 00 123 456, Ghaima Shades',
    '+966 00 123 4560, Ghaima Shades',
  ])

  later()
  store.change({ people: withPerson(store, 'p1', { mobile: '' }) })
  assert.equal(store.redo(), false, 'after a new change there is nothing to go forward to')
})

test('what is typed without a pause is one step, and there are twenty of them', () => {
  const store = opened(), type = (mobile: string) => store.change({ people: withPerson(store, 'p12', { mobile }) })
  for (const mobile of ['+966 00 123 4561', '+966 00 123 45', '+966 00 123 4569']) { type(mobile); later(900) }
  store.change({ people: withPerson(store, 'p12', { email: 'k@example.com' }) })
  store.undo()
  assert.deepEqual(
    [named(store, 'p12').mobile, named(store, 'p12').email],
    ['+966 00 123 4569', 'khalid@example.com'],
    'another field is another step',
  )
  type('1')
  store.undo()
  type('2')
  store.undo()
  assert.equal(named(store, 'p12').mobile, '+966 00 123 4569', 'what is typed after a step back is a step of its own')
  store.undo()
  assert.equal(named(store, 'p12').mobile, '+966 00 123 456')

  for (let i = 0; i < 30; i++) { later(); type(String(i)) }
  let steps = 0
  while (store.undo()) steps++
  assert.equal(steps, 20)
})

test('a change that changes nothing is no step and no news', () => {
  const store = opened()
  let told = 0
  store.on('doc', () => told++)
  store.change({ people: store.doc.people.map(person => ({ ...person })), settings: { ...store.doc.settings } })
  assert.deepEqual([told, store.undo()], [0, false])
  const stop = store.on('view', () => told++)
  store.show({ person: store.view.person })
  assert.equal(told, 0)
  store.show({ tab: 'card' })
  stop()
  store.show({ tab: 'greeting' })
  assert.deepEqual(
    [told, store.view.tab, store.undo()],
    [1, 'greeting', false],
    'what is on the screen is no step either, and who has stopped listening hears nothing',
  )
})

test('a message is told with the change that it belongs to', () => {
  const told: Both[] = [], store = opened(OWN, paper, said => told.push(said)), said = { ar: 'أُضيفت لمى.', en: 'Lama is in the list.' }
  store.change({ people: store.doc.people.slice(1) })
  store.change({ people: [...store.doc.people, { id: 'p4', nameEn: 'Lama' }] }, said)
  assert.deepEqual(told, [said])
})

test('a step back leaves alone what went out', () => {
  const store = opened(OWN)
  store.change({ office: { officeEn: 'Ghaima' } })
  const given = givenNow({ ...store.doc, designs: store.designs() }, ['card'])
  store.change({ given })
  store.undo()
  assert.deepEqual(store.doc, { ...OWN, given }, 'the download was no step, and it stays')
  assert.equal(store.undo(), false)
  store.redo()
  assert.deepEqual(store.doc, { ...OWN, office: { officeEn: 'Ghaima' }, given })
})

test('the page begins with two people who are marked as invented, and with one mistake', async () => {
  assert.deepEqual(TWO.people.map(({ sample, id }) => [sample, id]), [[true, 'p1'], [true, 'p2']])
  assert.equal(TWO.people.some(({ id }) => id === FIRST_VIEW.person), true)
  const store = opened(TWO)
  await settled()
  assert.deepEqual(toFix(store.problems()).map(({ code, person }) => `${person} ${code}`).filter(one => !one.includes('photo')), ['p2 phone.short'])
  for (const { mobile } of TWO.people) assert.match(mobile!, /^\+966 00 /, 'after +966 no real number begins with 0')
})

const SARA: Person = { id: 'p900', nameEn: 'Sara Al-Own' }
test('what is own stays when the invented people leave, and their company leaves with them', () => {
  assert.deepEqual([hasOwn(TWO), hasOwn(OWN)], [false, true])
  assert.deepEqual(ownOf(OWN), { people: OWN.people, office: OWN.office, sample: false })
  assert.deepEqual(ownOf(TWO), { people: [], office: {}, sample: false })
  const store = opened(TWO)
  store.change({ people: [...store.doc.people, SARA] })
  assert.deepEqual([store.doc.sample, hasOwn(store.doc)], [true, true], 'the invented ones are still there')
  store.change({ office: { ...store.doc.office, officeEn: 'Own Office', logo: '' } })
  store.change(ownOf(store.doc))
  assert.deepEqual([store.doc.people, store.doc.office, store.doc.sample, store.view.person], [[SARA], { officeEn: 'Own Office' }, false, 'p900'])
  store.undo()
  assert.deepEqual([store.doc.people.length, store.doc.sample], [3, true])
})

test('the sample is over when the last invented person is removed one by one, and one step brings it back', () => {
  const store = opened(TWO)
  store.change({ people: store.doc.people.slice(1) })
  assert.deepEqual([store.doc.sample, hasOwn(store.doc), store.doc.office], [true, false, SAMPLE_OFFICE])
  store.change({ people: [] })
  assert.deepEqual([store.doc.sample, hasOwn(store.doc), store.doc.office, store.view.person], [false, true, {}, ''])
  store.undo()
  assert.deepEqual([store.doc.sample, store.doc.people.length], [true, 1])
})

test('a company that is typed before the list comes in is kept', () => {
  const doc = { ...TWO, office: { ...TWO.office, officeAr: 'مكتبي' } }
  assert.deepEqual([hasOwn(doc), ownOf(doc).office], [true, { officeAr: 'مكتبي' }])
  assert.equal(hasOwn({ ...TWO, office: { ...TWO.office, logo: '' } }), false, 'whoever only takes the logo away has nothing to lose')
})

test('what went out of the sample says nothing about the first own list', () => {
  const store = opened()
  store.change({ given: givenNow({ ...store.doc, designs: store.designs() }, ['card']) })
  const { given } = store.doc
  store.change({ people: OWN.people, office: OWN.office, sample: false })
  assert.deepEqual(store.doc, OWN)
  assert.deepEqual(remarks(store), [], 'and neither do the remarks about it')
  store.undo()
  assert.deepEqual(store.doc, { ...SAMPLE, given })
  assert.equal(fixes(store), 5)
  store.redo()
  assert.deepEqual(store.doc, OWN)
})

test('who was ticked in the sample, and who signs there, are nobody in the first own list', () => {
  const store = opened(), { settings } = SAMPLE
  const sample = { ...settings, colour: '#0f766e', certificate: { ...settings.certificate, people: ['p2', 'p9'], signer: 'p3' } }
  store.change({ settings: sample })
  store.change({ people: OWN.people, office: OWN.office, sample: false })
  assert.deepEqual(store.doc.settings, { ...settings, colour: '#0f766e' }, 'the look stays')
  store.undo()
  assert.deepEqual(store.doc.settings, sample)
})

test('somebody is always chosen as long as there is a list', () => {
  const store = opened(OWN)
  const without = (id: string) => store.change({ people: store.doc.people.filter(person => person.id !== id) })
  const shown: string[] = []
  store.on('view', () => shown.push(store.view.person))
  without('p2')
  without('p3')
  without('p1')
  store.change({ people: [{ id: 'p4', nameEn: 'Lama' }] })
  assert.deepEqual(
    shown,
    ['p3', 'p1', '', 'p4'],
    'the next one, the last one when there is no next one, nobody, and the first name of a new list',
  )
})

test('the list of another office begins with its first person', async () => {
  const store = opened(), ways: [string, () => unknown][] = [
    ['the first own list', () => store.change({ people: OWN.people, office: OWN.office, sample: false })],
    ['back to the sample', () => store.undo()],
    ['forward again', () => store.redo()],
    ['a saved file', () => store.open(OWN_FILE, new Map())],
  ]
  for (const [what, act] of ways) {
    store.show({ person: 'p2' })
    await act()
    assert.equal(store.view.person, 'p1', `${what}: number 2 of one list is somebody else than number 2 of the other`)
  }
  store.show({ person: 'p2' })
  store.change({ people: withPerson(store, 'p2', { nameEn: 'Tomas' }) })
  assert.equal(store.view.person, 'p2', 'the same list, and the same person')
})

test('one changed person means one new layout', () => {
  const store = opened(), before = new Map(store.doc.people.map(({ id }) => [id, pagesOf(store, id)]))
  const fresh = (): string[] =>
    store.doc.people.filter(({ id }) => pagesOf(store, id).some((page, i) => page !== before.get(id)![i])).map(({ id }) => id)
  assert.deepEqual(fresh(), [])
  store.change({ people: withPerson(store, 'p12', { mobile: '+966 00 123 4560' }) })
  assert.deepEqual(fresh(), ['p12'])
  assert.match(JSON.stringify(pagesOf(store, 'p12')[0]), /123.4560/)

  const old = pagesOf(store, 'p2'), front = store.designs().find(({ part }) => part === 'front')!
  store.change({ settings: changeParts(store.doc.settings, front, 'titleEn', { hidden: true }) })
  assert.deepEqual(
    pagesOf(store, 'p2').map((page, i) => page === old[i]),
    [true, false, true, true, true, true],
    'a change of the front leaves the other pages as they are',
  )
  store.change({ office: { ...store.doc.office, web: 'example.org' } })
  assert.match(JSON.stringify(pagesOf(store, 'p2')[0]), /example\.org/)
})

test('everybody has a page of the certificate to look at, and only for those who are ticked it is checked', async () => {
  const store = opened(), kinds = store.pages(named(store, 'p2')).map(({ design }) => design.kind)
  assert.deepEqual(kinds, ['signature', 'card', 'card', 'greeting', 'greeting', 'certificate'])
  const certificate = (people: string[]): Settings => ({
    ...START,
    certificate: { ...START.certificate, people, facts: { ar: { reason: 'سبب '.repeat(100) }, en: { reason: 'reason '.repeat(100) } } },
  })
  store.change({ settings: certificate([]) })
  await settled()
  assert.ok(!store.problems().some(({ code }) => code === 'words.long'))
  store.change({ settings: certificate(['p2']) })
  await settled()
  assert.ok(store.problems().some(({ code, field }) => code === 'words.long' && field === 'certificate'))
})

test('the remarks are there from the start, and after a change the old ones stay until the new ones are complete', async () => {
  const store = opened(), first = store.problems()
  assert.equal(fixes(store), 5)
  assert.ok(!first.some(({ code }) => code === 'phone.example'), 'the numbers of the sample are right for a sample')
  let told = 0
  store.on('problems', () => told++)
  store.change({ people: withPerson(store, 'p12', { mobile: '+966 00 123 4560' }) })
  assert.equal(store.problems(), first)
  await settled()
  assert.deepEqual([fixes(store), told], [4, 1])
  store.change({ people: withPerson(store, 'p12', { titleEn: 'Supervisor' }) })
  await settled()
  assert.equal(told, 1, 'the same remarks are no news')
})

test('nobody who types has to wait for the remarks', async () => {
  // Each person takes 16 ms now.
  const slow: Kit = { ...paper, rise: (family, weight) => { mock.timers.tick(2); return paper.rise(family, weight) } }
  const store = opened(SAMPLE, slow)
  assert.deepEqual([store.problems().length, Date.now() - MORNING < 300], [0, true], 'a long list appears before all of it is checked')
  let at = Date.now(), longest = 0, told = 0
  store.on('problems', () => told++)
  for (let turn = 0; turn < 100; turn++) { await pause(); longest = Math.max(longest, Date.now() - at); at = Date.now() }
  assert.deepEqual([fixes(store), told], [5, 1])
  assert.ok(Date.now() - MORNING > 450 && longest < 100, `a turn after at most ${longest} ms, of ${Date.now() - MORNING} ms of work`)

  store.change({ settings: { ...START, colour: '#0a7a55' } })
  for (let turn = 0; turn < 3; turn++) await pause()
  const halfway = Date.now()
  store.change({ people: withPerson(store, 'p12', { mobile: '+966 00 123 4560' }) })
  await settled()
  assert.deepEqual([fixes(store), told, halfway < Date.now()], [4, 2, true], 'the old remarks stay until all pages are laid out again')

  const { pictures } = store, photo = named(store, 'p1').photo!
  let checks = 0
  pictures.has = name => { if (name === photo) checks++; return true }
  for (const mobile of ['+966 00 123 45', '+966 00 123 4', '+966 00 123']) store.change({ people: withPerson(store, 'p12', { mobile }) })
  await settled()
  assert.equal(checks, 1, 'a newer change drops the run that was not finished')
})

// ---- pictures

/** The fonts that somebody waited for. */
const fonts: string[] = []
/** As much of a browser as reading a picture needs. The address of a file is its kind here, and "broken" is no picture. */
Object.assign(URL, { createObjectURL: (file: Blob) => file.type, revokeObjectURL: () => {} })
Object.assign(globalThis, {
  ImageData: class {},
  Image: class {
    naturalWidth = 480
    naturalHeight = 600
    onload = (): void => {}
    onerror = (): void => {}
    set src(kind: string) { queueMicrotask(() => (kind === 'broken' ? this.onerror() : this.onload())) }
  },
  document: {
    fonts: { load: async (font: string) => { await pause(); fonts.push(font) } },
    createElement() {
      const pen = {
        canvas: {},
        drawImage() {},
        putImageData() {},
        getImageData: (_x: number, _y: number, width: number, height: number) => ({
          width,
          height,
          data: new Uint8ClampedArray(4 * width * height).fill(90),
        }),
      }
      return Object.assign(pen.canvas, {
        width: 0,
        height: 0,
        getContext: () => pen,
        toBlob: (done: (file: Blob) => void) => done(new Blob(['drawn'], { type: 'image/png' })),
      })
    },
  },
})
const PHOTO = new Blob(['a photo'], { type: 'image/jpeg' }), BROKEN = new Blob(['?'], { type: 'broken' })

test('a new picture has a name that none had before, so the next download knows who needs a new card', async () => {
  const store = opened(OWN), first = await store.putPicture(PHOTO, 'photo')
  store.change({ people: withPerson(store, 'p1', { photo: first }) })
  store.change({ given: givenNow({ ...store.doc, designs: store.designs() }, ['signature', 'card', 'greeting']) })
  const now = () => newSince({ ...store.doc, designs: store.designs() }, store.doc.given!)
  assert.deepEqual(now(), { signature: [], card: [], greeting: [] })

  const second = await store.putPicture(PHOTO, 'photo'), logo = await store.putPicture(PHOTO, 'logo')
  assert.equal(new Set([first, second, logo]).size, 3)
  later()
  store.change({ people: withPerson(store, 'p1', { photo: second }) })
  assert.deepEqual(now(), { signature: [], card: ['p1'], greeting: [] })
  assert.deepEqual([...store.toSave().pictures.keys()], [second], 'only what somebody uses is saved')
  store.undo()
  assert.deepEqual([named(store, 'p1').photo, store.pictures.has(first), [...store.toSave().pictures.keys()]], [first, true, [first]])

  const pictures = [...store.pictures.keys()]
  await assert.rejects(store.putPicture(BROKEN, 'logo'), (error: unknown) => error instanceof ListError && error.trouble === 'logo')
  assert.deepEqual([...store.pictures.keys()], pictures)
})

test('a photo that is replaced a year later has a new name too', async () => {
  const store = opened(OWN), first = await store.putPicture(PHOTO, 'photo')
  store.change({ people: withPerson(store, 'p1', { photo: first }) })
  store.change({ given: givenNow({ ...store.doc, designs: store.designs() }, ['card']) })
  // Replaced and saved before anybody downloads again: the saved file has only the second photo, but what went out names the first.
  const second = await store.putPicture(PHOTO, 'photo')
  store.change({ people: withPerson(store, 'p1', { photo: second }) })
  const { project, pictures } = store.toSave()

  const next = opened(OWN)
  mock.timers.setTime(Date.UTC(2027, 11, 24, 6))
  await next.open(project, pictures)
  next.change({ people: withPerson(next, 'p1', { photo: await next.putPicture(PHOTO, 'photo') }) })
  assert.deepEqual(newSince({ ...next.doc, designs: next.designs() }, next.doc.given!).card, ['p1'])
})

test('the place of a photo belongs to one person, and it is a step of Undo too', async () => {
  const store = opened(OWN)
  const photo = await store.putPicture(PHOTO, 'photo')
  const place = () => { const { middle, zoom } = store.pictures.get(photo)!; return { middle, zoom } }
  store.change({ people: withPerson(store, 'p1', { photo }) })
  later()
  const before = [pagesOf(store, 'p1'), pagesOf(store, 'p2')]
  let told = 0
  store.on('pictures', () => told++)
  store.placePicture(photo, { zoom: 1.5 })
  store.placePicture(photo, { zoom: 2 })
  store.placePicture(photo, { middle: { x: 0.4, y: 0.3 } })
  assert.deepEqual([place(), told], [{ middle: { x: 0.4, y: 0.3 }, zoom: 2 }, 3])
  assert.notEqual(pagesOf(store, 'p1')[1], before[0]![1])
  assert.equal(pagesOf(store, 'p2')[1], before[1]![1])
  store.undo()
  assert.deepEqual([place(), named(store, 'p1').photo, told], [{ middle: undefined, zoom: undefined }, photo, 4], 'dragging is one step')
  store.redo()
  assert.equal(place().zoom, 2)
  store.placePicture('nobody', { zoom: 3 })
})

test('what is saved and opened again is the same', async () => {
  const store = opened()
  const photo = await store.putPicture(PHOTO, 'photo'), logo = await store.putPicture(PHOTO, 'logo')
  store.change({
    people: withPerson(store, 'p7', { photo, version: 'en', right: { 'mobile.twice': '1' } }),
    office: { ...SAMPLE_OFFICE, logo },
    settings: { ...START, colour: '#0a7a55', texts: { 'greeting.ramadan': { wishEn: 'All the best' } } },
  })
  store.placePicture(photo, { middle: { x: 0.5, y: 0.25 }, zoom: 1.5 })
  store.change({ given: givenNow({ ...store.doc, designs: store.designs() }, ['card']) })
  const { project, pictures } = store.toSave()
  const file = await saveProject(project, pictures)
  const again = await openProject(new Uint8Array(await file.arrayBuffer()))

  const other = opened(OWN)
  other.change({ given: givenNow({ ...other.doc, designs: other.designs() }, ['card']) })
  const { given } = other.doc
  await other.open(again.project, again.pictures)
  assert.deepEqual(other.doc, store.doc)
  assert.deepEqual(
    [other.pictures.get(photo)!.zoom, other.pictures.get(photo)!.middle, !!other.pictures.get(logo)!.logo],
    [1.5, { x: 0.5, y: 0.25 }, true],
  )
  assert.deepEqual(remarks(other), remarks(store))
  other.undo()
  assert.deepEqual(other.doc, { ...OWN, given }, 'a file that was opened by mistake is one step back, with what went out of this office')
})

test('nobody who has left the list is saved with it, and a step back still knows everything', () => {
  const store = opened(OWN)
  store.change({ given: givenNow({ ...store.doc, designs: store.designs() }, ['signature', 'card']) })
  later()
  store.change({ people: OWN.people.slice(1) })
  const { given } = store.toSave().project
  assert.deepEqual(given!.card!.people.map(({ id }) => id), ['p2', 'p3'])
  assert.ok(!JSON.stringify(store.toSave().project).includes('Dana'))
  store.undo()
  assert.deepEqual(newSince({ ...store.doc, designs: store.designs() }, store.doc.given!).card, [], 'she has her card already')
  later()
  store.change({ people: [{ id: 'p77', nameEn: 'Sara Al-Own' }] })
  assert.equal(store.toSave().project.given, undefined, 'the list of another company')
})

test('a picture in a saved file that cannot be read is left out, and the list says so', async () => {
  const store = opened(OWN)
  const people = [{ id: 'p1', nameEn: 'Dana', photo: 'photo-1' }, { id: 'p2', nameEn: 'Mona', photo: 'photo-2' }]
  await store.open({ ...OWN_FILE, people }, new Map([['photo-1', { file: BROKEN }], ['photo-2', { file: PHOTO }]]))
  assert.deepEqual([[...store.pictures.keys()], remarks(store)], [['photo-2'], ['p1 photo.unknown']])
})

test('the letters that a list has chosen are there before anything is laid out with them', async () => {
  const store = opened(OWN), { greeting, certificate } = START
  const asked = () => ['Aref Ruqaa', 'Reem Kufi'].filter(name => fonts.some(font => font.includes(name)))
  await store.open(OWN_FILE, new Map())
  assert.deepEqual(asked(), [], 'who does not use them does not wait for them')
  for (const [settings, wanted] of [
    [{ ...START, greeting: { ...greeting, letters: 'hand' } }, ['Aref Ruqaa']],
    [{ ...START, certificate: { ...certificate, letters: 'kufi' } }, ['Reem Kufi']],
    [{ ...START, greeting: { ...greeting, letters: 'kufi' }, certificate: { ...certificate, letters: 'hand' } }, ['Aref Ruqaa', 'Reem Kufi']],
  ] as const) {
    fonts.length = 0
    store.on('doc', () => fonts.push('drawn'))
    await store.open({ ...OWN_FILE, settings }, new Map())
    assert.ok(fonts.at(-1) === 'drawn', `asked for in this order: ${fonts}`)
    assert.deepEqual(asked(), wanted)
  }
})

test('when everything is removed, no step leads back to it', async () => {
  const store = opened(OWN), photo = await store.putPicture(PHOTO, 'photo')
  store.change({ people: withPerson(store, 'p1', { photo }) })
  store.undo()
  await store.open(SAMPLE, new Map() as Pictures, true)
  assert.deepEqual([store.doc, store.undo(), store.redo(), store.pictures.size], [SAMPLE, false, false, 0])
})

test('everything that goes out comes from the store', () => {
  const store = opened(), progress = () => {}, job = store.job({ progress })
  assert.deepEqual(job, {
    people: store.doc.people, office: store.doc.office, designs: store.designs(), pictures: store.pictures, kit: paper, language: 'en',
    progress,
  })
  assert.deepEqual([store.coming().day, store.coming().inDays], ['ramadan', 46])
  later(60 * 24 * 60 * 60 * 1000)
  assert.deepEqual(
    [store.coming().day, store.designs().find(({ kind }) => kind === 'greeting')!.day],
    ['founding', 'founding'],
    'a page that stays open for weeks knows what day it is',
  )
})

test('what belongs together on the screen changes together', () => {
  const store = opened()
  const name = { page: 'front', id: 'nameEn' } as const
  const photo = { page: 'front', id: 'photo' } as const
  const after = { page: 'certificate', id: 'afterAr' } as const
  /** What is asked for, everything that changes by it, and why. Each line begins where the one before has ended. */
  const steps: [Partial<View>, Partial<View>, string][] = [
    [{ sheet: 'privacy' }, { sheet: 'privacy' }, 'a window lies over the page, and nothing changes below it'],
    [{ sheet: undefined }, { sheet: undefined }, 'nor when it is closed'],
    [{ tab: 'card' }, { tab: 'card', slip: 'card', place: 'results' }, 'a tab brings its slip, and on a phone the results'],
    [{ part: name }, { part: name, slip: 'part' }, 'a part that somebody has clicked has a slip of its own'],
    [{ person: 'p3' }, { person: 'p3' }, 'the next person: the same part stays chosen'],
    [{ part: photo }, { part: photo, slip: 'crop' }, 'a photo is placed'],
    [{ part: undefined }, { part: undefined, slip: 'card' }, 'back to all settings of the card'],
    [{ part: name }, { part: name, slip: 'part' }, 'and to a part again'],
    [{ together: true }, { together: true, part: undefined, slip: 'card' }, 'all at once: no part is chosen'],
    [{ lang: 'ar' }, { lang: 'ar' }, 'another language changes nothing else'],
    [{ person: 'p4' }, { person: 'p4', together: false }, 'a click on one of them makes it large'],
    [{ sheet: 'handout' }, { sheet: 'handout', place: 'download' }, 'handing out is a place of its own on a phone'],
    [{ person: 'p5' }, { person: 'p5' }, 'who looks at somebody else is still handing out'],
    [{ place: 'list' }, { place: 'list', sheet: undefined }, 'who goes to another place is not'],
    [{ together: true }, { together: true }, 'all at once again'],
    [{ sheet: 'making' }, { sheet: 'making', place: 'download' }, 'the files are being made'],
    [{ sheet: 'ready' }, { sheet: 'ready' }, 'and are ready'],
    [{ sheet: undefined }, { sheet: undefined, place: 'results' }, 'then the results are there again'],
    [{ sheet: 'handout' }, { sheet: 'handout', place: 'download' }, 'handing out again'],
    [
      { tab: 'greeting' },
      { tab: 'greeting', slip: 'greeting', together: false, sheet: undefined, place: 'results' },
      'another tab begins with one piece',
    ],
    [{ sheet: 'handout' }, { sheet: 'handout', place: 'download' }, 'once more'],
    [
      { tab: 'all', place: 'list', person: 'p12' },
      { tab: 'all', slip: undefined, sheet: undefined, place: 'list', person: 'p12' },
      '"Fix first": what is named holds, here the list',
    ],
    [{ slip: 'look' }, { slip: 'look', place: 'results' }, 'logo and colour'],
    [{ slip: undefined }, { slip: undefined }, 'can be closed'],
    [{ tab: 'certificate' }, { tab: 'certificate', slip: 'certificate' }, 'the certificate'],
    [{ place: 'list' }, { place: 'list' }, '"12 chosen": the ticks are in the list, and the tab stays open'],
    [{ together: true }, { together: true }, 'all certificates'],
    [{ part: after }, { part: after, slip: 'part', together: false }, 'a part belongs to one piece'],
    [{ slip: 'look' }, { slip: 'look', tab: 'all', part: undefined, place: 'results' }, 'logo and colour belong to all pieces'],
    [{ sheet: 'handout' }, { sheet: 'handout', place: 'download' }, 'and a last time'],
    [{ paper: 'bring' }, { paper: 'bring', sheet: undefined, place: 'list' }, 'a list comes in'],
    [{ tab: 'all' }, { slip: undefined, paper: 'list', place: 'results' }, 'and is there'],
    [{ tab: 'all' }, {}, 'what is there already is no news'],
  ]
  for (const [asked, changed, why] of steps) {
    const before = store.view
    store.show(asked)
    const names = Object.keys(before) as (keyof View)[]
    assert.deepEqual(
      Object.fromEntries(names.filter(name => store.view[name] !== before[name]).map(name => [name, store.view[name]])),
      changed,
      why,
    )
  }
})

test('the paper is as wide as the work on it needs', () => {
  const width = (view: Partial<View>): string => paperOf({ lang: 'en', ...FIRST_VIEW, ...view })
  assert.equal(width({}), 'list')
  assert.equal(width({ together: true }), 'list')
  for (const view of [
    { tab: 'card' }, { slip: 'look' }, { slip: 'part' }, { sheet: 'handout' }, { sheet: 'making' }, { sheet: 'ready' },
  ] as const)
    assert.equal(width(view), 'narrow', JSON.stringify(view))
  for (const sheet of ['letters', 'privacy', 'about', 'remove'] as const)
    assert.equal(width({ sheet }), 'list', `${sheet} lies over the page, and nothing moves below it`)
  for (const view of [{}, { tab: 'card' }, { slip: 'look' }] as const)
    assert.equal(width({ ...view, paper: 'bring' }), 'wide', 'a list that comes in needs all the room')
})
