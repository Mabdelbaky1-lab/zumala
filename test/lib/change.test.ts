// Changes by hand: size, place, colour and wording of single parts, and what the panel beside a page says about them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changed, withChange, type Change, type Changes } from '../../src/lib/change.ts'
import { frameOf, moved, panelFor, photoMoved, resized, type Panel } from '../../src/lib/click.ts'
import { contrast, palette } from '../../src/lib/colour.ts'
import { layout, type Kit } from '../../src/lib/layout.ts'
import { OCCASIONS } from '../../src/lib/occasions.ts'
import {
  SAFE, type CodeItem, type DrawingItem, type ImageItem, type Page, type ShapeItem, type TextItem,
} from '../../src/lib/page.ts'
import { detailsOf, type Details, type Office, type Person } from '../../src/lib/person.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { behind, groundOf } from '../../src/lib/seen.ts'
import { cut } from '../../src/lib/table.ts'
import { FACES } from '../../src/lib/type.ts'
import { VISITOR } from './examples/look.ts'
import { COLOUR, dressed, inside, PAGES, pageOf, paper, textsOf, titleOf, usual, VERSIONS } from './kit.ts'

const who = (person: Partial<Person> = {}, office: Office = {}): Details => detailsOf(
  { ...SAMPLE_PEOPLE[13]!, photo: 'p', ...person },
  { ...SAMPLE_OFFICE, logo: 'l', ...office })
const find = <Item>(page: Page, id: string) => page.items.find(item => item.id === id) as Item
const [front, back, letter] = [pageOf('card', 'weave', 'front'), pageOf('card', 'weave', 'back'), pageOf('card', 'letter', 'front')]
const sign = pageOf('signature', 'weave')

test('without changes the look is the look, and a part that does not exist is no problem', () => {
  for (const look of PAGES) {
    assert.deepEqual(changed(look, {}), look, titleOf(look))
    assert.deepEqual(changed(look, { nobody: { dx: 5, scale: 2 } }), look, titleOf(look))
  }
})

test('every part of every look can be moved, enlarged and made smaller, and no word leaves the safe area', () => {
  for (const look of [VISITOR, ...PAGES]) {
    for (const id of new Set(look.layers.map(layer => layer.id))) {
      for (const change of [{ scale: 1.6 }, { scale: 0.7 }, { dx: look.w, dy: look.h }, { dx: -look.w, dy: -look.h, scale: 1.3 }]) {
        for (const version of VERSIONS) {
          const design = dressed(look, { version, changes: { [id]: change } }), safe = SAFE[look.kind]
          for (const photo of ['', 'p']) for (const logo of ['', 'l']) {
            const page = layout(design, who({ photo }, { logo }), paper)
            const title = `${titleOf(look)}, ${id}, ${JSON.stringify(change)}, ${version}`
            for (const { id, box } of page.items) {
              assert.ok(
                Object.values(box).every(value => Number.isFinite(value) && (look.kind !== 'signature' || Number.isInteger(value)))
                  && box.w > 0
                  && box.h > 0,
                `${title}: ${id}`)
            }
            if (look.kind !== 'signature') {
              for (const text of textsOf(page)) {
                assert.ok(inside(text.box, { x: safe, y: safe, w: look.w - 2 * safe, h: look.h - 2 * safe }), `${title}: ${text.id}`)
              }
            }
          }
        }
      }
    }
  }
})

test('one change holds with and without a photo and in every language', () => {
  for (const version of VERSIONS) for (const photo of ['', 'p']) {
    const [was, now] = ([
      {},
      { number: { scale: 1.2, color: 'brandText' } },
    ] as Changes[]).map(changes =>
      find<TextItem>(layout(dressed(front, { version, changes }), who({ photo }), paper), 'number')) as [TextItem, TextItem]
    assert.ok(Math.abs(now.size / was.size - 1.2) < 1e-9, `${version} ${photo}`)
    assert.equal(now.color, palette(COLOUR).brandText)
  }
})

test('a larger line grows from the side where its language begins, a title from its baseline, a name from its middle', () => {
  const by = { scale: 1.1 }
  const page = (changes = {}) =>
    layout(dressed(letter, { changes }), who({ nameAr: 'هدى', nameEn: 'Huda', titleAr: 'محاسبة', titleEn: 'Clerk' }), usual)
  const was = page(), now = page({ nameAr: by, nameEn: by, titleAr: by, titleEn: by })
  for (const id of ['nameAr', 'nameEn', 'titleAr', 'titleEn']) {
    const [a, b] = [was, now].map(page => find<TextItem>(page, id)) as [TextItem, TextItem]
    const [from, to] = [a.lines[0]!, b.lines[0]!]
    const centre = id.startsWith('name') ? FACES.name[id === 'nameAr' ? 'ar' : 'en'].centre : 0
    assert.ok(Math.abs(b.size / a.size - 1.1) < 1e-9 && to.w > from.w, id)
    assert.ok(Math.abs(from.base - centre * a.size - (to.base - centre * b.size)) < 1e-9, id)
    assert.ok(Math.abs(id.endsWith('Ar') ? from.x + from.w - to.x - to.w : from.x - to.x) < 1e-9, id)
  }
})

test('a photo that runs off the card stays on its edge, and a ground stays a ground', () => {
  const page = layout(
    dressed(front, { changes: { photo: { dx: 9, scale: 0.8 }, ground: { dx: 9, scale: 0.5, color: '#ffeedd' } } }),
    who(),
    paper)
  const { box } = find<ImageItem>(page, 'photo')
  assert.deepEqual([box.x, box.y, +box.w.toFixed(6)], [-3, -3, 34.8])
  assert.deepEqual(find<ImageItem>(page, 'ground').box, { x: -3, y: -3, w: 59.98, h: 91.6 })
  assert.equal(find<{ fill: string }>(page, 'ground').fill, '#ffeedd')
})

test('on a ground that somebody picked, a logo in one colour stays in sight, also when the look shows it dark', () => {
  let tried = 0
  for (const look of PAGES) for (const colour of [COLOUR, '#ffc42e', '#111111']) for (const picked of ['ink', 'brand', 'spark'] as const) {
    if (!look.layers.some(({ id }) => id === 'ground')) continue
    const asked = new Set<string | undefined>()
    const kit: Kit = { ...paper, picture: (name, ink) => { asked.add(ink); return paper.picture(name) } }
    const page = layout(dressed(look, { colour, changes: { ground: { color: picked } } }), who(), kit)
    const logo = page.items.find((item): item is ImageItem => item.id === 'logo'), { fill } = find<ShapeItem>(page, 'ground')
    if (!logo?.ink || groundOf(page, logo) !== fill) continue
    assert.ok(contrast(logo.ink, fill) >= 3, `${titleOf(look)} in ${colour} on ${picked}: ${contrast(logo.ink, fill).toFixed(2)}`)
    assert.ok(asked.has(logo.ink), 'the page for everyone brings along only the colours that were asked for')
    tried++
  }
  assert.ok(tried > 20, String(tried))
})

test('on a ground that somebody picked, quiet lines stay quiet and the sign of the day stays in sight', () => {
  for (const look of [pageOf('card', 'axis', 'front'), pageOf('card', 'axis', 'back'), pageOf('certificate', 'axis')]) {
    for (const ground of ['ink', 'brand', 'spark', '#ffffff'] as const) for (const color of [undefined, 'ink', 'brand', 'spark'] as const) {
      const page = layout(dressed(look, { changes: { ground: { color: ground }, ...(color && { lines: { color } }) } }), who(), paper)
      const away = contrast(find<DrawingItem>(page, 'lines').marks[0]!.fill!, find<ShapeItem>(page, 'ground').fill)
      assert.ok(away > 1.03 && away <= 1.3, `${titleOf(look)}, ${color ?? 'as designed'} on ${ground}: ${away.toFixed(2)}`)
    }
  }
  for (const day of OCCASIONS) for (const color of ['ink', 'brand', 'spark', '#ffffff'] as const) {
    const page = layout(dressed(pageOf('greeting', 'words', 'square'), { day, changes: { ground: { color } } }), who(), paper)
    const { fill } = find<ShapeItem>(page, 'ground'), { marks } = find<DrawingItem>(page, 'sign')
    const seen = marks.map(mark => contrast(mark.fill!, fill)), title = `${day} on ${color}: ${seen.map(n => n.toFixed(2))}`
    assert.ok(Math.max(...seen) >= 1.6, title)
    if (day === 'founding') assert.equal(marks.at(-1)!.fill, fill, 'the ground is seen through the opening')
    if (day === 'adha') assert.ok(seen[0]! < seen[1]!, `${title}: the dark part of the moon stays the dark part`)
  }
})

test('in a signature a larger name pushes the rest down, and the mail table still comes out whole', () => {
  for (const look of PAGES.filter(({ kind }) => kind === 'signature')) for (const version of VERSIONS) for (const photo of ['', 'p']) {
    const [was, now] = [1, 1.4].map(scale => {
      const changes = { nameAr: { scale }, nameEn: { scale } }
      return layout(dressed(look, { version, changes }), who({ photo }), paper)
    }) as [Page, Page]
    assert.ok(now.h >= was.h, `${titleOf(look)} ${version}`)
    assert.ok(!('clash' in cut(now)), `${titleOf(look)} ${version} ${photo}`)
  }
})

test('own words, a part that is switched off, and one that is switched on', () => {
  const page = layout(
    dressed(back, { version: 'en', texts: { foundEn: 'Is this your card?' }, changes: { pleaseEn: { hidden: true } } }),
    who(),
    paper)
  const has = (changes = {}) => layout(dressed(sign, { version: 'en', changes }), who(), paper).items.some(({ id }) => id === 'web')
  assert.equal(find<TextItem>(page, 'foundEn').lines[0]!.text, 'Is this your card?')
  assert.equal(find(page, 'pleaseEn'), undefined)
  assert.deepEqual([has(), has({ web: { hidden: false } })], [false, true])
})

test('a picked colour takes the place of all colours in a drawing of its own, and a code to scan stays black', () => {
  const page = layout(dressed(VISITOR, { changes: { waves: { color: '#b3203d' }, code: { color: '#ffe21a' } } }), who(), paper)
  assert.deepEqual(
    find<DrawingItem>(page, 'waves').marks.map(({ fill, line }) => [fill, line]),
    [['#b3203d', undefined], [undefined, '#b3203d']])
  assert.equal(find<CodeItem>(page, 'code').color, '#000000')
})

test('corners of a photo, and "Smaller letters" instead of a second line', () => {
  const page = (changes = {}, person = {}) => layout(dressed(front, { changes }), who(person), paper)
  const { box } = find<ImageItem>(page(), 'photo')
  const [square, round] = [0, 0.5].map(corners => find<ImageItem>(page({ photo: { corners } }), 'photo')) as [ImageItem, ImageItem]
  assert.deepEqual([square.radius, square.box, round.radius], [0, box, 0.25 * Math.min(round.box.w, round.box.h)])
  const long = { nameEn: 'Abdulrahman Abdulaziz Al-Sharabati' }
  const [two, one] = [undefined, true].map(oneLine => find<TextItem>(page({ nameEn: { oneLine } }, long), 'nameEn')) as [TextItem, TextItem]
  assert.equal(two.lines.length, 2)
  assert.equal(one.lines.length, 1)
  assert.ok(one.size < two.size)
  assert.deepEqual(find<TextItem>(page({ nameEn: { oneLine: false } }, long), 'nameEn'), two, 'back to "Two lines": as at the start')
})

test('"Circle" is a circle, on every look: inside the old frame, and clear of the edge that the photo ran over', () => {
  for (const look of PAGES) for (const version of VERSIONS) {
    const [was, now] = ([
      { photo: { hidden: false } },
      { photo: { hidden: false, corners: 1 } },
    ] as Changes[]).map(changes =>
      layout(
        dressed(look, { version, changes }),
        who({ photo: 'p' }),
        paper).items.find((item): item is ImageItem => item.id === 'photo' && item.kind === 'image')) as [ImageItem?, ImageItem?]
    const title = `${titleOf(look)} ${version}`
    if (!was || !now) { assert.equal(was, now, title); continue }
    const { x, y, w, h } = now.box
    assert.ok(w === h && now.radius === w / 2 && w > 0.5 * Math.min(was.box.w, was.box.h), title)
    assert.ok(x >= was.box.x && y >= was.box.y && x + w <= was.box.x + was.box.w && y + h <= was.box.y + was.box.h, title)
    assert.ok(x > 0 && y > 0 && x + w < look.w, `${title}: not at the edge`)
    assert.ok(Math.abs(now.crop.w - now.crop.h) < 1e-6, `${title}: a face is not stretched`)
    if (look.kind === 'signature') assert.ok([x, y, w].every(Number.isInteger), title)
  }
})

test('"Rounded" shows four round corners on every look: the photo leaves the edge that it ran over, and never grows', () => {
  for (const look of PAGES) for (const version of VERSIONS) {
    const [was, now] = [{ hidden: false }, { hidden: false, corners: 0.25 }].map(photo => {
      const { items } = layout(dressed(look, { version, changes: { photo } }), who({ photo: 'p' }), paper)
      return items.find((item): item is ImageItem => item.id === 'photo' && item.kind === 'image')
    }) as [ImageItem?, ImageItem?]
    const title = `${titleOf(look)} ${version}`
    if (!was || !now) { assert.equal(was, now, title); continue }
    const { x, y, w, h } = now.box
    const edge = [was.box.x <= 0, was.box.y <= 0, was.box.x + was.box.w >= look.w, was.box.y + was.box.h >= look.h]
    assert.ok(now.radius && now.radius > 0.1 * Math.min(w, h), title)
    if (look.kind === 'signature') { assert.deepEqual(now.box, was.box, `${title}: no knife cuts along the edge of a mail`); continue }
    assert.ok(x > 0 && y > 0 && x + w < look.w && y + h <= look.h, `${title}: no corner is cut off`)
    assert.ok(x >= was.box.x && y >= was.box.y && x + w <= was.box.x + was.box.w + 1e-9 && y + h <= was.box.y + was.box.h + 1e-9, title)
    if (!edge.includes(true)) assert.deepEqual(now.box, was.box, `${title}: a photo that stood free stays where it was`)
    assert.ok(Math.abs(now.crop.w / now.crop.h - w / h) < 1e-6, `${title}: a face is not stretched`)
  }
})

test('a change that changes nothing is not kept, one change can hold for two parts, and no change at all means "as designed"', () => {
  const one = withChange({}, ['nameAr', 'nameEn'], { scale: 1.2, dx: 0 })
  assert.deepEqual(one, { nameAr: { scale: 1.2 }, nameEn: { scale: 1.2 } })
  assert.deepEqual(withChange(one, 'nameAr', { scale: 1, dx: 0, dy: 0, oneLine: false }), { nameEn: { scale: 1.2 } })
  assert.deepEqual(withChange(one, ['nameAr', 'nameEn']), {})
  assert.deepEqual(
    one,
    { nameAr: { scale: 1.2 }, nameEn: { scale: 1.2 } },
    'the old settings stay as they were, so they can be brought back')
  assert.deepEqual(withChange({}, 'web', { hidden: false }), { web: { hidden: false } }, 'switched on is a change too')
  assert.deepEqual(withChange({}, 'nameEn', { oneLine: true }), { nameEn: { oneLine: true } }, '"Smaller letters" too')
})

// ---- the panel

test('the panel: points on paper, pixels on a screen, places from where the language begins, colours that can be read', () => {
  const design = dressed(letter)
  const page = layout(design, who(), paper)
  const [ar, en, photo] = ['nameAr', 'nameEn', 'photo'].map(id => panelFor(design, page, id)!) as [Panel, Panel, Panel]
  assert.deepEqual([ar.unit, ar.from, en.from, photo.unit], ['pt', 'right', 'left', 'mm'])
  assert.ok(Math.abs(ar.size * (25.4 / 72) - find<TextItem>(page, 'nameAr').full) < 1e-9)
  assert.ok(Math.abs(ar.pair! - (100 * ar.size) / en.size) < 1e-9, 'an Arabic line shows how large it is beside the English one')
  assert.equal(en.pair, undefined)
  assert.equal(ar.side, page.w - ar.frame.x - ar.frame.w)
  for (const { shown } of ar.colours) {
    for (const ground of behind(page, find<TextItem>(page, 'nameAr'))) assert.ok(contrast(shown, ground) >= 4.5, shown)
  }
  const greeting = dressed(pageOf('greeting', 'scene', 'square'))
  const picture = layout(greeting, who(), paper)
  const panel = panelFor(greeting, picture, 'greetingAr')!
  assert.deepEqual([panel.unit, panel.from, panel.sizeStep, panel.placeStep, panel.key], ['px', 'middle', 4, 5, 1])
  assert.equal(panelFor(design, page, 'nobody'), undefined)
})

/** What the look gets after a change in the panel. */
const after = (look: typeof front, id: string, make: (panel: Panel, page: Page) => Change) => {
  const design = dressed(look), page = layout(design, who(), paper), panel = panelFor(design, page, id)!
  return { panel, page, now: layout(dressed(look, { changes: { [id]: make(panel, page) } }), who(), paper) }
}
test('a size from the panel is the size on the page, and never less than a third or more than three times the designed one', () => {
  const { panel, page, now } = after(front, 'number', panel => resized(panel, {}, panel.size + 1.5))
  assert.ok(Math.abs(find<TextItem>(now, 'number').size - find<TextItem>(page, 'number').size - 1.5 * (25.4 / 72)) < 1e-3)
  assert.deepEqual(
    [resized(panel, {}, 0).scale, resized(panel, {}, 1e6).scale, resized(panel, { scale: 1.2 }, panel.size * 2).scale],
    [0.3, 3, 2.4])
})

test('a part moves by what was dragged, stops at the safe edge, and does not collect more than it moved', () => {
  const { panel, page, now } = after(front, 'number', (panel, page) => moved(panel, page, {}, 2, -3))
  const was = frameOf(page, 'number')!
  const is = frameOf(now, 'number')!
  assert.deepEqual([is.x - was.x, is.y - was.y].map(n => +n.toFixed(3)), [2, -3])
  const far = moved(panel, page, {}, 1e4, 1e4), end = frameOf(layout(dressed(front, { changes: { number: far } }), who(), paper), 'number')!
  assert.ok(inside(end, { x: 3, y: 3, w: page.w - 6, h: page.h - 6 }, 0.01), JSON.stringify(end))
  assert.ok(far.dx! < page.w && far.dy! < page.h)
})

test('a photo is moved inside its frame for one person, and never past its edge', () => {
  const { page } = after(front, 'photo', () => ({}))
  const photo = find<ImageItem>(page, 'photo')
  const size = { w: 480, h: 600 }
  const { x, y } = photoMoved(size, photo, 0, 0)
  assert.ok(
    photoMoved(size, photo, 5, 0).x <= x && photoMoved(size, photo, 0, 5).y <= y,
    'dragged to the right, more of the left side can be seen')
  for (const far of [-1e5, 1e5]) {
    const end = photoMoved(size, photo, far, far)
    assert.ok(end.x >= 0 && end.x <= 1 && end.y >= 0 && end.y <= 1)
  }
  const middle = photoMoved(size, photo, 3, 3), next = layout(dressed(front), who(), { ...paper, picture: () => ({ ...size, middle }) })
  const { x: again, y: too } = photoMoved(size, find<ImageItem>(next, 'photo'), 0, 0)
  assert.ok(Math.abs(again - middle.x) < 1e-3 && Math.abs(too - middle.y) < 1e-3, 'what was dragged is what is drawn')
})
