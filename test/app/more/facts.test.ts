// What the slip of a certificate asks for has to be what its sentences can say, no more and no less.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { askedFor, hoursIn, withFact, type Fact } from '../../../src/app/more/facts.ts'
import { createStore, FIRST_VIEW } from '../../../src/app/store.ts'
import { certificateWords, missingFact, type Certificate, type Settings } from '../../../src/lib/index.ts'
import { paper } from '../../lib/kit.ts'
import { SAMPLE } from '../sample.ts'

const KINDS: Certificate[] = ['thanks', 'attended', 'finished'], ALL: Fact[] = ['reason', 'course', 'place', 'hours']
const settingsFor = (kind: Certificate): Settings => ({ ...SAMPLE.settings, certificate: { ...SAMPLE.settings.certificate, kind } })
/** The lines of one part of the certificate that Huda gets. */
function read(settings: Settings, id: string): string {
  const store = createStore({ doc: { ...SAMPLE, settings }, view: { lang: 'ar', ...FIRST_VIEW }, pictures: new Map() }, paper)
  const { page } = store.pages(store.doc.people[1]!).find(({ design }) => design.kind === 'certificate')!
  const item = page.items.find(item => item.id === id)
  return item?.kind === 'text' ? item.lines.map(({ text }) => text).join(' ').replace(/\u00a0/g, ' ').replace(/[\u202a\u202c]/g, '') : ''
}

test('each kind asks for every fact that its sentences can say, and for nothing else', () => {
  for (const kind of KINDS) {
    const words = (facts: object): string => JSON.stringify(certificateWords(kind, { ar: facts, en: facts }))
    assert.deepEqual(askedFor(kind).map(({ fact }) => fact), ALL.filter(fact => words({ [fact]: 'x' }) !== words({})), kind)
  }
})

test('only what no sentence can do without is needed', () => {
  for (const kind of KINDS) {
    const needed = askedFor(kind).filter(({ needed }) => needed).map(({ fact }) => fact)
    assert.deepEqual(needed, [missingFact(settingsFor(kind))].filter(Boolean), kind)
    const filled = needed.reduce((settings, fact) => withFact(settings, fact, 'x', 'en'), settingsFor(kind))
    assert.equal(missingFact(filled), undefined, 'one language is enough')
  }
})

test('the number of hours that somebody types is said the right way, in both sentences and both languages', () => {
  const said: Record<string, [attended: string, finished: string, english: string]> = {
    1: ['ومدتها ساعة واحدة.', 'بعد ساعة واحدة من التدريب.', 'one hour'],
    2: ['ومدتها ساعتان.', 'بعد ساعتين من التدريب.', '2 hours'],
    3: ['ومدتها 3 ساعات.', 'بعد 3 ساعات من التدريب.', '3 hours'],
    11: ['ومدتها 11 ساعة.', 'بعد 11 ساعة من التدريب.', '11 hours'],
    100: ['ومدتها 100 ساعة.', 'بعد 100 ساعة من التدريب.', '100 hours'],
  }
  for (const [typed, [attended, finished, english]] of Object.entries(said)) {
    const after = (kind: Certificate): Settings =>
      withFact(withFact(settingsFor(kind), 'course', 'السلامة', 'ar'), 'hours', hoursIn(typed))
    for (const [kind, arabic] of [['attended', attended], ['finished', finished]] as const) {
      assert.ok(read(after(kind), 'afterAr').endsWith(arabic), `${typed}: ${read(after(kind), 'afterAr')}`)
      assert.match(read(after(kind), 'afterEn'), new RegExp(`\\b${english}\\b`))
    }
  }
})

test('the field for the hours takes a number and nothing else, from any keyboard', () => {
  const taken = {
    16: '16', '١٦': '١٦', '۱۶': '۱۶', '16 hours': '16', two: '', '-4': '4',
    '1.5': '1.5', '1,5': '1.5', '١٫٥': '١.٥', '1،5': '1.5', '1.': '1.', '.': '0.', '.5': '0.5', '1.2.5': '1.25',
  }
  for (const [typed, number] of Object.entries(taken)) assert.equal(hoursIn(typed), number, typed)
  const said = (typed: string): string => {
    const settings = withFact(withFact(settingsFor('finished'), 'course', 'Safety', 'en'), 'hours', hoursIn(typed))
    return `${read(settings, 'afterAr')} ${read(settings, 'afterEn')}`
  }
  assert.match(said('٣'), /بعد 3 ساعات من.*after 3 hours of/)
  assert.match(said('١٫٥'), /بعد ساعة ونصف من.*after 1\.5 hours of/)
  assert.doesNotMatch(said('.'), /بعد|after/)
})

test('a fact is kept for the next kind, and an empty field leaves nothing behind', () => {
  const thanks = withFact(settingsFor('thanks'), 'reason', 'the opening of the new branch', 'en')
  const course = withFact({ ...thanks, certificate: { ...thanks.certificate, kind: 'attended' } }, 'course', 'Working safely at height', 'en')
  assert.deepEqual(course.certificate.facts, {
    ar: {}, en: { reason: 'the opening of the new branch', course: 'Working safely at height' },
  })
  assert.equal(JSON.stringify(withFact(thanks, 'reason', '', 'en')), JSON.stringify(settingsFor('thanks')))
  assert.deepEqual(thanks.certificate.facts.en, { reason: 'the opening of the new branch' }, 'settings are never changed in place')
})

test('when the person who signs leaves the list, the line for the signature goes and nothing else changes', () => {
  const texts = (people: typeof SAMPLE.people): string[] => {
    const doc = { ...SAMPLE, people, settings: withFact(settingsFor('finished'), 'course', 'Working safely at height', 'en') }
    const store = createStore({ doc, view: { lang: 'en', ...FIRST_VIEW }, pictures: new Map() }, paper)
    const { page } = store.pages(people.find(({ id }) => id === 'p2')!).find(({ design }) => design.kind === 'certificate')!
    return page.items.map(item => JSON.stringify(item))
  }
  const before = texts(SAMPLE.people), after = texts(SAMPLE.people.filter(({ id }) => id !== 'p1'))
  const gone = before.filter(item => !after.includes(item)).map(item => JSON.parse(item).id)
  assert.deepEqual([...new Set(gone)].sort(), ['rule', 'signerAr', 'signerEn', 'signerTitleAr', 'signerTitleEn'])
  assert.deepEqual(after.filter(item => !before.includes(item)), [])
})
