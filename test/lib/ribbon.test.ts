// The woven name on its own: above the pieces, for a door sign, and the sign of every letter.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { palette, threads } from '../../src/lib/colour.ts'
import { stepsOf, type Box, type Page } from '../../src/lib/page.ts'
import { bandToSave, letterSigns, ribbon, wovenName } from '../../src/lib/ribbon.ts'
import { SAMPLE_PEOPLE } from '../../src/lib/sample.ts'
import { letters } from '../../src/lib/weave.ts'
import { COLOUR, inside } from './kit.ts'

const colours = palette(COLOUR), [ground, signs, grains] = threads(colours) as [string, string, string]
const marksOf = (page: Page) => page.items.flatMap(item => (item.kind === 'drawing' ? item.marks : []))
/** The box around everything of one colour. */
function around(page: Page, colour: string): Box | undefined {
  const places = marksOf(page).filter(({ fill }) => fill === colour).flatMap(({ d }) => stepsOf(d).flatMap(([, numbers]) => numbers))
  const xs = places.filter((_, i) => i % 2 === 0)
  const ys = places.filter((_, i) => i % 2 === 1)
  return places.length
    ? { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
    : undefined
}
const drawn = (page: Page) => JSON.stringify(marksOf(page))

test('one person has one band, from the Arabic name if there is one', () => {
  const huda = SAMPLE_PEOPLE[1]!
  const shafiq = SAMPLE_PEOPLE[8]!
  const band = (person: Parameters<typeof ribbon>[0]) => drawn(ribbon(person, 745, 40, colours))
  assert.equal(band(huda), band({ nameAr: huda.nameAr }))
  assert.notEqual(band(huda), band({ nameEn: huda.nameEn }))
  assert.equal(band(shafiq), band({ nameEn: 'Shafiq Mondal' }), 'without an Arabic name the English one is woven by its sound')
  assert.equal(band(huda), drawn(wovenName('هدى الوراق', 745, 40, colours)))
  assert.equal(band({ nameAr: 'د. هدى الوراق' }), band(huda), 'a title is no part of the name, here as on a card')
})

test('the ribbon fills its place from edge to edge, however wide the desk is', () => {
  for (const [w, h] of [[320, 40], [745, 40], [2400, 40], [586, 64]] as const) {
    const page = ribbon(SAMPLE_PEOPLE[1]!, w, h, colours), place = { x: 0, y: 0, w, h }
    assert.deepEqual([page.w, page.h, page.unit, page.bleed], [w, h, 'px', 0])
    assert.deepEqual(around(page, ground), place)
    assert.ok(inside(around(page, signs)!, place), 'and nothing leaves it')
  }
  assert.ok(around(wovenName('', 745, 40, colours), grains), 'before somebody has typed a name there are only the small dots')
})

test('30 signs in the order of the alphabet, each in the middle of its square, with the dots where the letter has them', () => {
  const all = letterSigns(colours)
  assert.equal(all.map(({ letter }) => letter).join(' '), 'ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي ى ة')
  assert.equal(new Set(all.map(({ page }) => drawn(page))).size, 30)
  for (const { letter, page } of all) {
    const sign = around(page, signs)!, dots = around(page, grains), middle = page.w / 2
    assert.deepEqual([page.w, around(page, ground)], [page.h, { x: 0, y: 0, w: page.w, h: page.h }], letter)
    for (const { x, w } of dots ? [sign, dots] : [sign]) {
      assert.ok(Math.abs(x + w / 2 - middle) < 1e-6 && x >= page.w / 10, `${letter} stands in the middle and keeps away from the edge`)
    }
    assert.equal(
      dots ? (dots.y + dots.h / 2 < sign.y + sign.h / 2 ? 'above' : 'below') : 'none',
      'بجي'.includes(letter) ? 'below' : 'تثخذزشضظغفقنة'.includes(letter) ? 'above' : 'none',
      letter)
  }
  const known = all.map(({ letter }) => letter)
  for (const { nameAr, nameEn } of SAMPLE_PEOPLE) {
    assert.ok(
      letters(nameAr ?? nameEn!).every(letter => letter === ' ' || known.includes(letter)),
      `every letter of ${nameEn} is among them`)
  }
})

test('the band to save is 2400 by 300 pixels, with the same margin above and below', () => {
  const page = bandToSave('هدى الوراق', colours), [margin] = page.items, band = around(page, ground)!
  assert.deepEqual([page.w, page.h], [2400, 300])
  assert.ok(margin?.kind === 'shape' && margin.fill === colours.cream && inside({ x: 0, y: 0, w: 2400, h: 300 }, margin.box))
  assert.deepEqual([band.x, band.w], [0, 2400])
  assert.ok(band.y > 20 && Math.abs(band.y - (300 - band.y - band.h)) < 1e-6, `${band.y} above, ${300 - band.y - band.h} below`)
})
