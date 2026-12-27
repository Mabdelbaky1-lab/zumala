// Awning, Lines, Band and Quiet: what makes each of them this one, in the mail, on the card and on the certificate. That nothing touches,
// that every word can be read and that every long name has its room is checked in looks.test.ts, for all looks alike.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TEXTS } from '../../src/app/texts.ts'
import { CORNERS } from '../../src/lib/change.ts'
import { fieldsIn, type Look, type QrCode } from '../../src/lib/design.ts'
import { layout } from '../../src/lib/layout.ts'
import { LOOKS, lookOf } from '../../src/lib/looks.ts'
import type { Box, Page } from '../../src/lib/page.ts'
import { detailsOf, type Details, type Version } from '../../src/lib/person.ts'
import { qr } from '../../src/lib/qr.ts'
import { touching } from '../../src/lib/seen.ts'
import { designsOf, START } from '../../src/lib/settings.ts'
import { signatureOf } from '../../src/lib/signature.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { COLOUR, dressed, EVERYONE, inside, pageOf, paper, textsOf, titleOf, usual, VERSIONS } from './kit.ts'

const STYLES = ['awning', 'lines', 'band', 'quiet']
const huda = SAMPLE_PEOPLE[1]!
const who = (more = {}, office = {}): Details => detailsOf({ ...huda, photo: 'p', ...more }, { ...SAMPLE_OFFICE, ...office })
const shapes = (page: Page, id: string): Box[] => page.items.filter(item => item.kind === 'shape' && item.id === id).map(({ box }) => box)
const round = (n: number): number => +n.toFixed(2)
/** Front and back in both formats. */
const cardsOf = (id: string, part: Look['part']): Look[] =>
  (['upright', 'wide'] as const).map(format => lookOf('card', id, format).pages.find(page => page.part === part)!)

test('the names of the looks are the words on their tiles', () => {
  for (const kind of ['signature', 'card', 'certificate'] as const) for (const { id, name } of LOOKS[kind]) {
    const key = id as keyof typeof TEXTS.en.slips.look.styles
    assert.deepEqual([name.en, name.ar], [TEXTS.en.slips.look.styles[key], TEXTS.ar.slips.look.styles[key]])
  }
})

test('each of the four has both formats, and is upright as long as nobody has chosen', () => {
  for (const id of STYLES) {
    assert.deepEqual([undefined, 'upright', 'wide'].map(format => lookOf('card', id, format as 'wide').pages.map(({ w, h, part }) => `${part} ${w} ${h}`)), [
      ['front 53.98 85.6', 'back 53.98 85.6'], ['front 53.98 85.6', 'back 53.98 85.6'], ['front 85.6 53.98', 'back 85.6 53.98'],
    ])
  }
})

test('the strip on top of a signature is made of coloured cells, begins where the language begins, and needs no picture', () => {
  const strip = (id: string, version: Version = 'both') =>
    shapes(layout(dressed(pageOf('signature', id), { version }), who({ photo: '' }), paper), 'roof').map(({ x, y, w, h }) => [x, y, w, h].join(' '))
  const cells = (from: number) => Array.from({ length: 11 }, (_, i) => `${from + 40 * i} 4 20 8`)
  assert.deepEqual(strip('awning'), ['0 0 440 4', ...cells(0)])
  assert.deepEqual([strip('awning', 'en'), strip('awning', 'ar')], [strip('awning'), ['0 0 440 4', ...cells(20)]])
  assert.deepEqual([strip('lines'), strip('band'), strip('quiet')], [['0 0 440 2', '0 5 440 2', '0 10 440 2'], ['0 0 440 8'], []])
  for (const id of STYLES) for (const version of VERSIONS) {
    const page = layout(dressed(pageOf('signature', id), { version }), who({ photo: '' }), paper), signature = signatureOf(page, () => undefined)
    if ('clash' in signature) assert.fail(`${id}: ${signature.clash}`)
    assert.equal(signature.length, 'fine')
    assert.ok(!/<img|url\(|background-image/.test(signature.html), id)
    assert.equal(signature.html.split(`bgcolor="${COLOUR}"`).length - 1, strip(id).length, `${id}: every cell has its colour as an attribute`)
  }
})

test('the photo has a frame that follows it, whatever its place, its size and its corners are', () => {
  for (const id of STYLES) for (const look of cardsOf(id, 'front')) {
    const page = (change = {}) => layout(dressed(look, { changes: { photo: change } }), who(), paper).items.filter(item => item.id === 'photo')
    for (const change of [{}, { dx: 1, dy: 2, scale: 0.8 }, { corners: CORNERS.circle }, { corners: CORNERS.square }]) {
      const [frame, photo] = page(change)
      assert.ok(frame?.kind === 'shape' && photo?.kind === 'image', titleOf(look))
      const { x, y, w, h } = photo.box
      assert.deepEqual(
        [frame.box, frame.radius].map(all => JSON.stringify(all)),
        [{ x: x - 0.7, y: y - 0.7, w: w + 1.4, h: h + 1.4 }, photo.radius + 0.7].map(all => JSON.stringify(all)))
    }
    assert.deepEqual(page({ hidden: true }), [])
  }
})

test('without a photo the first letter stands in its place', () => {
  for (const id of STYLES) for (const look of cardsOf(id, 'front')) for (const version of VERSIONS) {
    const page = layout(dressed(look, { version }), who({ photo: '' }), paper)
    assert.deepEqual(textsOf(page).filter(({ id }) => id.startsWith('initial')).map(({ lines }) => lines[0]!.text), [version === 'en' ? 'H' : 'هـ'])
  }
})

test('the words "Staff no." stand beside the number in the languages of the card, and go with it', () => {
  for (const id of STYLES) for (const look of cardsOf(id, 'front')) for (const version of VERSIONS) {
    const words = (more = {}, changes = {}) => {
      const page = layout(dressed(look, { version, changes }), who(more), paper)
      return [...textsOf(page).filter(({ id }) => id.startsWith('number')), ...page.items.filter(({ id }) => id === 'rule')]
        .map(item => (item.kind === 'text' ? item.lines[0]!.text : item.id))
    }
    const english = version === 'ar' ? [] : ['Staff no.'], arabic = version === 'en' ? [] : ['الرقم الوظيفي']
    assert.deepEqual(words(), [who().number, ...english, ...arabic, 'rule'], titleOf(look))
    assert.deepEqual([words({ number: '' }), words({}, { number: { hidden: true } })], [[], []], `${titleOf(look)}: without a number`)
  }
})

test('the name of the company stands beside its logo, but not when the logo has it already', () => {
  const office = { ...SAMPLE_OFFICE, logo: 'l' }
  const names = (look: string, format: 'upright' | 'wide', version: Version, nameInLogo: boolean) => {
    const settings = { ...START, card: { look, format, version }, nameInLogo }
    const front = designsOf(settings, office, SAMPLE_PEOPLE, '2026-12-24').find(({ part }) => part === 'front')!
    return textsOf(layout(front, detailsOf(huda, office), paper)).filter(({ id }) => id.startsWith('office')).map(({ id }) => id).join(' ')
  }
  for (const id of STYLES) {
    assert.equal(names(id, 'upright', 'both', false), 'officeAr officeEn')
    assert.deepEqual([names(id, 'wide', 'both', false), names(id, 'wide', 'en', false)], ['officeAr', 'officeEn'])
    for (const format of ['upright', 'wide'] as const) for (const version of VERSIONS) assert.equal(names(id, format, version, true), '')
  }
})

test('the lines are drawn from the company name: the same name gives the same lines, another name gives others', () => {
  const lines = (officeAr: string, look: Look) => layout(dressed(look), who({}, { officeAr }), paper).items
    .flatMap(item => (item.kind === 'drawing' && item.id === 'lines' ? item.marks.map(({ d }) => d) : []))
  for (const look of [...cardsOf('lines', 'front'), ...cardsOf('lines', 'back'), pageOf('certificate', 'lines')]) {
    assert.ok(lines('غيمة للمظلات', look).length, titleOf(look))
    assert.deepEqual(lines('غيمة للمظلات', look), lines('غيمة للمظلات', look))
    assert.notEqual(String(lines('غيمة للمظلات', look)), String(lines('كثيب للمساحة والخرائط', look)))
  }
})

test('the head and the foot of the certificates have the measures of the design', () => {
  const page = (id: string) => layout(dressed(pageOf('certificate', id)), who(), paper)
  /** How far something at the head reaches down, and where the foot begins. */
  const down = (id: string, part: string) => round(Math.max(...shapes(page(id), part).filter(({ y }) => y < 100).map(({ y, h }) => y + h)))
  const foot = (id: string) => round(210 - shapes(page(id), 'edge').at(-1)!.y)
  assert.deepEqual([down('awning', 'hem'), down('lines', 'roof'), down('band', 'roof'), down('quiet', 'edge')], [27.75, 25, 20, 4.6])
  const light = shapes(page('awning'), 'hem').filter(({ x }) => x >= 0 && x < 297)
  assert.deepEqual([light.length, light[0]!.w, light[0]!.x], [11, 13.5, 13.5], '22 scallops, and every second one is light')
  assert.deepEqual(STYLES.map(foot), [4.6, 4.6, 4.6, 4.6])
  for (const id of STYLES) assert.ok(!page(id).items.some(({ id }) => id === 'band'), `${id}: no woven band`)
})

/** What detailsFor() adds for an office that wants a code on the back of its cards. */
const withCode = (office: Details, code: QrCode): Details =>
  ({ ...office, code: code, [code === 'web' ? 'codeWeb' : 'codeContact']: code }) as Details
test('a code on the back stands in a box of 26 mm, black on white, and everything else makes room for it', () => {
  for (const id of STYLES) for (const look of cardsOf(id, 'back')) for (const version of VERSIONS) for (const logo of ['', 'l']) {
    for (const [office, person, colour] of EVERYONE.slice(26)) for (const code of ['web', 'contact'] as const) {
      const details = detailsOf(code === 'contact' ? person : { id: '' }, { ...office, logo })
      const page = layout(dressed(look, { version, code, colour }), withCode(details, code), usual), title = `${titleOf(look)}, ${version}, ${code}`
      const [square, more] = page.items.filter(item => item.kind === 'code')
      assert.ok(square && !more, title)
      assert.equal(square.color, '#000000')
      assert.ok(square.box.w <= 26 && square.box.w > 26 - square.cells.length * square.step, title)
      const under = page.items.slice(0, page.items.indexOf(square)).filter(item => item.kind === 'shape' && !item.id.startsWith('ground'))
      const plate = under.findLast(({ box }) => inside(square.box, box))
      assert.equal(plate?.kind === 'shape' ? plate.fill : '#ffffff', '#ffffff', `${title}: on white`)
      assert.ok(plate?.id === 'code' || !under.some(({ box }) => box.x < square.box.x + square.box.w && box.y < square.box.y + square.box.h
        && square.box.x < box.x + box.w && square.box.y < box.y + box.h), `${title}: nothing coloured behind it`)
      assert.deepEqual(touching(page), [], title)
      assert.ok(textsOf(page).some(({ id }) => id === 'officePhone'), title)
    }
  }
})

test('the code for the website holds its address and nothing else, however the office has typed it', () => {
  const back = dressed(cardsOf('quiet', 'back')[0]!, { code: 'web' })
  for (const web of ['example.com', 'https://example.com']) {
    const code = layout(back, withCode(detailsOf({ id: '' }, { ...SAMPLE_OFFICE, web }), 'web'), paper).items.find(({ kind }) => kind === 'code')
    assert.ok(code?.kind === 'code')
    assert.deepEqual(code.cells, qr('https://example.com'), web)
  }
})

test('only the chosen code counts as printed, so nobody is asked for a detail that is on no card', () => {
  const fields = (code?: QrCode) => fieldsIn([dressed(cardsOf('band', 'back')[0]!, { code })])
  assert.deepEqual([fields(), fields('web')], [[], []])
  assert.ok(fields('contact').includes('mobile'))
})
