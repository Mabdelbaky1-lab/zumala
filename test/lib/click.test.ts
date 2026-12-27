// A click finds a part, the part has a name in both languages, and the panel knows what can be changed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withChange } from '../../src/lib/change.ts'
import { frameOf, moved, offers, panelFor, partAt, partsIn, resized } from '../../src/lib/click.ts'
import { detailsFor } from '../../src/lib/handover.ts'
import { layout } from '../../src/lib/layout.ts'
import { isGround } from '../../src/lib/page.ts'
import { detailsOf } from '../../src/lib/person.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { partName } from '../../src/lib/say.ts'
import { letterBoxes } from '../../src/lib/seen.ts'
import { VISITOR } from './examples/look.ts'
import { codesOf, daysOf, dressed, inside, PAGES, pageOf, paper, textsOf, titleOf, VERSIONS } from './kit.ts'

const who = (more = {}) => detailsOf({ ...SAMPLE_PEOPLE[1]!, photo: 'p', ...more }, { ...SAMPLE_OFFICE, logo: 'l' })
const front = pageOf('card', 'weave', 'front')

test('every part of every look has a name in both languages', () => {
  for (const { layers } of PAGES) for (const { id } of layers) {
    assert.match(partName(id, 'ar'), /^[\u0600-\u06FF ]+$/, id)
    assert.match(partName(id, 'en'), /^[A-Z][A-Za-z -]+$/, id)
  }
  assert.deepEqual(
    [partName('titleEn', 'ar', true), partName('nameAr', 'en', true), partName('nameEn', 'en', true), partName('nameAr', 'en')],
    ['المسمى الوظيفي بالإنجليزية', 'Name in Arabic', 'Name in English', 'Name'])
  assert.equal(partName('ornament', 'ar'), 'ornament', 'a part of an own look')
  assert.deepEqual(
    ['code', 'roof', 'hem', 'letterGround', 'numberWordAr'].map(id => partName(id, 'en', true)),
    [
      'Code to scan', 'Field of colour', 'Edge of the awning', 'Background of the letter',
      'Words beside the number in Arabic',
    ])
})

test('a click on any word finds that word, whatever lies behind it', () => {
  for (const look of PAGES) for (const day of daysOf(look)) for (const version of VERSIONS) {
    const page = layout(dressed(look, { version, ...(day && { day }) }), who(), paper)
    for (const text of textsOf(page)) {
      for (const box of letterBoxes(text)) {
        assert.equal(partAt(page, box.x + box.w / 2, box.y + box.h / 2), text, `${titleOf(look)}, ${version}: ${text.id}`)
      }
    }
  }
})

test('the empty room of a line belongs to what lies behind, and a finger may miss a little', () => {
  const page = layout(dressed(front), who(), paper)
  const number = textsOf(page).find(({ id }) => id === 'number')!
  const box = letterBoxes(number)[0]!
  const y = box.y + box.h / 2
  const photo = frameOf(page, 'photo')!
  assert.equal(partAt(page, box.x - 1.5, y)?.id, 'ground')
  assert.equal(partAt(page, box.x - 1.5, y, 2)?.id, 'number')
  assert.equal(partAt(page, Math.max(1, photo.x + 1), photo.y + photo.h / 2)?.id, 'photo')
  assert.equal(partAt(page, -9, -9), undefined)
  assert.deepEqual(
    partAt(page, box.x + 0.1, y)!.kind === 'text' && number.fields,
    ['number'],
    'the part leads back to the column of the list')
})

test('the panel: what comes from the list is changed in the list, what is said once is changed here', () => {
  const of = (kind: Parameters<typeof pageOf>[0], look: string, part: Parameters<typeof pageOf>[2], id: string) =>
    offers(pageOf(kind, look, part), id).join(' ')
  assert.equal(of('card', 'weave', 'front', 'titleAr'), 'size place colour list off')
  assert.equal(of('card', 'weave', 'back', 'foundAr'), 'size place colour words off')
  assert.equal(of('greeting', 'scene', 'square', 'greetingAr'), 'size place colour words off')
  assert.equal(of('greeting', 'scene', 'square', 'officeAr'), 'size place colour words off')
  assert.equal(of('card', 'weave', 'front', 'photo'), 'size place off')
  assert.equal(of('card', 'weave', 'front', 'logo'), 'size place colour off')
  assert.equal(of('card', 'weave', 'front', 'ground'), 'colour')
  assert.equal(of('card', 'weave', 'front', 'band'), 'off')
  assert.equal(of('card', 'band', 'front', 'roof'), 'colour', 'light words stand on it, so it cannot go')
  assert.equal(of('card', 'band', 'front', 'photo'), 'size place off')
  assert.equal(
    of('signature', 'weave', undefined, 'nameAr'),
    'size colour list off',
    'in a signature the parts push each other, and nothing floats')
  assert.equal(of('card', 'weave', 'front', 'nobody'), '')
  assert.deepEqual(
    ['code', 'waves'].map(id => offers(VISITOR, id).join(' ')),
    ['size place off', 'colour off'],
    'a code to scan stays black on white, or no phone reads it')
  assert.match(of('card', 'letter', 'back', 'markAr'), /words/)
  assert.match(of('card', 'letter', 'front', 'initialAr'), /list/)
  assert.deepEqual([of('card', 'axis', 'front', 'band'), of('card', 'axis', 'front', 'lines')], ['off', 'colour off'])
  assert.deepEqual(
    [of('greeting', 'scene', 'square', 'scene'), of('greeting', 'picture', 'square', 'picture')],
    ['', ''],
    'the picture of the day is the greeting itself')
})

test('one name, one part: no look keeps two different things under the same name', () => {
  for (const look of PAGES) {
    const seen = new Map<string, string>()
    for (const layer of look.layers) {
      const what = `${layer.kind} ${layer.kind === 'drawing' ? layer.draw : layer.kind === 'picture' ? layer.from : ''}`
      assert.equal(seen.get(layer.id) ?? what, what, `${titleOf(look)} ${layer.id}`)
      seen.set(layer.id, what)
    }
  }
})

test('the frame around a part holds all its letters, and a part that is not on the page has none', () => {
  for (const look of PAGES) {
    const page = layout(dressed(look), who(), paper)
    for (const text of textsOf(page)) {
      for (const box of letterBoxes(text)) assert.ok(inside(box, frameOf(page, text.id)!), `${titleOf(look)}: ${text.id}`)
    }
    for (const item of page.items) {
      if (!isGround(page, item.box)) {
        assert.ok(offers(look, item.id).length, `${titleOf(look)}: nothing can be done with ${item.id}`)
      }
    }
    assert.equal(frameOf(page, 'nobody'), undefined)
  }
})

test('the ticks: every detail once, both languages of it together, and those that are off can be switched on', () => {
  const ticks = (version: 'both' | 'ar', changes = {}) =>
    partsIn(dressed(pageOf('signature', 'weave'), { version, changes })).map(({ ids, hidden }) => `${hidden ? '-' : '+'}${ids.join('/')}`)
  assert.deepEqual(ticks('both').filter(tick => /name|title|web|officePhone|address/.test(tick)), [
    '+nameEn/nameAr', '+titleEn/titleAr', '-officePhone', '-web', '-addressEn/addressAr',
  ])
  assert.deepEqual(ticks('ar').filter(tick => /name|title/.test(tick)), ['+nameAr', '+titleAr'])
  assert.ok(ticks('both', { web: { hidden: false }, titleAr: { hidden: true }, titleEn: { hidden: true } })
    .join()
    .includes('-titleEn/titleAr'))
  assert.ok(ticks('both', { web: { hidden: false } }).includes('+web'))
})

test('no dead control: whatever size or place the panel offers changes the page, for every part of every look', () => {
  let tried = 0
  const all = PAGES.flatMap(look => [...daysOf(look).slice(0, 2).map(day => ({ look, day })), ...codesOf(look).slice(1).map(code => ({ look, code }))])
  for (const { look, ...chosen } of all) for (const version of VERSIONS) {
    const designOf = (changes = {}) => dressed(look, { version, changes, ...chosen }), design = designOf()
    const person = { ...SAMPLE_PEOPLE[1]!, photo: 'p' }, office = { ...SAMPLE_OFFICE, logo: 'l' }
    const pageWith = (changes = {}) => layout(designOf(changes), detailsFor(person, design, office), paper)
    const page = pageWith()
    for (const id of new Set(page.items.map(item => item.id))) {
      const panel = panelFor(design, page, id)!
      const step = page.kind === 'card' ? 0.5 : page.kind === 'certificate' ? 1 : 5
      const seen = (at: typeof page) => JSON.stringify(frameOf(at, id))
      const ways = [
        ...(panel.offers.includes('size') ? [resized(panel, {}, panel.size * 0.6)] : []),
        ...(panel.offers.includes('place')
          ? [
            ...(panel.free.side ? [moved(panel, page, {}, step, 0), moved(panel, page, {}, -step, 0)] : []),
            ...(panel.free.top ? [moved(panel, page, {}, 0, step), moved(panel, page, {}, 0, -step)] : []),
          ]
          : []),
      ].filter(({ dx = 0, dy = 0, scale = 1 }) => dx || dy || scale !== 1) // at the safe edge there is nowhere left to go
      for (const change of ways) {
        assert.notEqual(
          seen(pageWith(withChange({}, id, change))),
          seen(page),
          `${titleOf(look)} ${version} ${id} ${JSON.stringify(change)}`)
        tried++
      }
      if (!panel.free.side) {
        assert.equal(moved(panel, page, {}, step, 0).dx, 0, 'what runs over the edge stays there, and is not kept as a change')
      }
    }
  }
  assert.ok(tried > 1000, String(tried))
  const photo = (changes = {}) => {
    const design = dressed(front, { changes }), page = layout(design, who(), paper)
    return panelFor(design, page, 'photo')!
  }
  assert.deepEqual(
    [photo().free, photo().offers],
    [{ side: false, top: false }, ['size', 'off']],
    'the photo of this card runs over the edge')
  assert.deepEqual(
    [photo({ photo: { corners: 1 } }).free, photo({ photo: { corners: 1 } }).offers],
    [{ side: true, top: true }, ['size', 'place', 'off']],
    'a round one stands free')
})

test('three colours, three results: each looks on the page the way the panel shows it, for every part of every look', () => {
  let tried = 0
  const all = [VISITOR, ...PAGES].flatMap(look => daysOf(look).flatMap(day => VERSIONS.map(version => ({ look, day, version }))))
  for (const { look, day, version } of all) for (const plate of [false, true]) {
    const designOf = (changes = {}) => dressed(look, { version, changes, plate, ...(day && { day }) })
    const pageOf = (changes = {}) => layout(designOf(changes), who(), paper)
    const nothingHidden = Object.fromEntries(partsIn(designOf()).flatMap(({ ids }) => ids.map(id => [id, { hidden: false }])))
    const page = pageOf(nothingHidden)
    for (const id of new Set(page.items.map(item => item.id))) {
      if (!offers(look, id).includes('colour') || (plate && id !== 'logo')) continue
      const title = `${titleOf(look)} ${day ?? ''} ${version} ${id}${plate ? ' on its plate' : ''}`
      const results = panelFor(designOf(nothingHidden), page, id)!.colours.map(({ role, shown }) => {
        const picked = pageOf({ ...nothingHidden, [id]: { hidden: false, color: role } })
        const part = JSON.stringify(picked.items.filter(item => item.id === id))
        assert.ok(part.includes(shown), `${title}: ${role} is shown as ${shown}`)
        tried++
        return part
      })
      assert.equal(new Set(results).size, 3, `${title}: a colour that changes nothing`)
    }
  }
  assert.ok(tried > 1000, String(tried))
})
