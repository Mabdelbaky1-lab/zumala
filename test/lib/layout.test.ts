// One page from one look and one person: every place and every size is decided here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dress, fieldsIn, forPerson, type Design, type Look } from '../../src/lib/design.ts'
import { layout } from '../../src/lib/layout.ts'
import type { ImageItem, TextItem } from '../../src/lib/page.ts'
import { detailsOf, versionFor, type Details } from '../../src/lib/person.ts'
import { signatureOf } from '../../src/lib/signature.ts'
import { cut } from '../../src/lib/table.ts'
import { bySide } from '../../src/lib/parts.ts'
import { card, COLOUR, mail, paper, text, textsOf } from './kit.ts'

const part = (design: Design, who: Details, id: string, kit = paper) => layout(design, who, kit).items.find(item => item.id === id)!
const words = (design: Design, who: Details, id: string, kit = paper) => part(design, who, id, kit) as TextItem
const near = (a: number, b: number, message = '') => assert.ok(Math.abs(a - b) < 1e-9, `${message}: ${a}, ${b}`)

test('one text, one direction: also when its second line begins with an English word', () => {
  const { lines } = words(
    card([text('t', 5, 5, 20, 12, [{ field: 'titleAr' }], { size: 2 })]),
    { titleAr: 'مدير قسم المساندة IT Support - 24/7' },
    't')
  assert.ok(lines.length > 1 && lines.some(line => line.text.startsWith('IT')))
  assert.ok(lines.every(line => line.dir === 'rtl'))
})

test('what is printed: one way of writing numbers, everything safe from the direction of the line', () => {
  const who = detailsOf(
    { id: 'p1', nameAr: 'هدى  الحربي', mobile: '0522000967', email: 'huda@example.com' },
    { officeAr: 'غيمة', home: 'SA' })
  assert.equal(who.mobile, '\u202A+966\u00A052\u00A0200\u00A00967\u202C')
  assert.deepEqual([who.nameAr, who.firstAr, who.restAr, who.officeAr], ['هدى الحربي', 'هدى', 'الحربي', 'غيمة'])
  assert.equal(detailsOf({ id: 'p1', mobile: '050 123' }).mobile, '\u202A050\u00A0123\u202C') // a wrong number stays as typed
})

// ---- signatures

test('the letters decide about their order, the field about the side: "IT Support" in the Arabic column stands at the right', () => {
  const [ar, en, end, number] = textsOf(layout(
    mail(
      text('titleAr', 0, 0, 200, 10, [{ field: 'titleAr' }]),
      text('titleEn', 0, 20, 200, 10, [{ field: 'titleEn' }]),
      text('officeAr', 0, 40, 200, 10, [{ field: 'officeAr' }], { align: 'end' }),
      text('number', 0, 60, 200, 10, [{ field: 'number' }])),
    { titleAr: 'IT Support', titleEn: 'الدعم الفني', officeAr: 'Ghaima', number: '0101' },
    paper))
  assert.deepEqual([ar, en, end, number].map(item => [item!.align, item!.lines[0]!.dir]), [
    ['right', 'ltr'], ['left', 'rtl'], ['left', 'ltr'], ['left', 'ltr'],
  ])
  assert.equal(ar!.lines[0]!.x + ar!.lines[0]!.w, 200, 'at the right edge')
})

test('an empty detail disappears together with its gap', () => {
  const design = mail(
    text('name', 0, 0, 200, 20, [{ field: 'nameEn' }]),
    text('phone', 0, 30, 200, 20, ['Tel ', { field: 'phone' }]),
    text('mail', 0, 60, 200, 20, [{ field: 'email' }]))
  const full = { nameEn: 'A', phone: '1', email: 'a@example.com' }, short = { nameEn: 'A', email: 'a@example.com' }
  assert.equal(part(design, short, 'mail').box.y, part(design, full, 'phone').box.y)
  assert.equal(part(design, short, 'phone'), undefined)
  const one = words(design, full, 'name').box.h
  assert.deepEqual([layout(design, full, paper).h, layout(design, short, paper).h], [3 * one + 20, 2 * one + 10])
})

test('a long name pushes down what is below it; both languages stay in step; the logo does not move', () => {
  const design = mail(
    text('ar', 0, 0, 90, 20, [{ field: 'nameAr' }]),
    text('en', 100, 0, 50, 20, ['x']),
    text('arBelow', 0, 25, 90, 20, ['ب']),
    text('enBelow', 100, 25, 50, 20, ['y']),
    text('logo', 160, 10, 40, 20, ['z']))
  const y = (id: string, nameAr: string) => part(design, { nameAr }, id).box.y
  const long = 'عبد الرحمن بن صالح الحمدان'
  const { lines, lead } = words(design, { nameAr: long }, 'ar')
  assert.equal(lines.length, 2)
  assert.equal(y('arBelow', long) - y('arBelow', 'هدى'), lead)
  assert.equal(y('enBelow', long), y('arBelow', long))
  assert.deepEqual([y('logo', 'هدى'), y('logo', long)], [10, 10])
})

test('a plate or a photo that may stretch grows with the text, and the photo is never pulled out of shape', () => {
  const design = mail(
    { id: 'plate', kind: 'shape', fill: '#112233', stretch: true, box: { x: 0, y: 0, w: 200, h: 60 } },
    { id: 'photo', kind: 'picture', from: 'photo', stretch: true, box: { x: 140, y: 0, w: 60, h: 60 } },
    text('name', 10, 10, 90, 20, [{ field: 'nameAr' }]),
    text('title', 10, 32, 90, 20, ['t']))
  const [short, long] = [
    'هدى', 'عبد الرحمن بن صالح الحمدان',
  ].map(nameAr => layout(design, { nameAr, photo: 'me' }, paper)) as [ReturnType<typeof layout>, ReturnType<typeof layout>]
  const { lead } = long.items.find(item => item.id === 'name') as TextItem
  const photo = long.items.find(item => item.kind === 'image') as ImageItem
  assert.equal(long.h - short.h, lead)
  assert.deepEqual(long.items.slice(0, 2).map(item => item.box.h), [long.h, long.h])
  near(photo.crop.w / photo.crop.h, photo.box.w / photo.box.h)
})

test('a word that cannot wrap gets smaller, because it would push the mail apart', () => {
  const design = mail(text('mail', 0, 0, 100, 20, [{ field: 'email' }])), one = (email: string) => words(design, { email }, 'mail')
  assert.equal(one('a@example.com').fit, 'as designed')
  assert.equal(one('abdulrahman@example.com').fit, 'smaller')
  assert.equal(one('a'.repeat(60)).fit, 'too long')
  for (const email of ['abdulrahman@example.com', 'a'.repeat(60)]) assert.ok(one(email).lines[0]!.w <= 100)
})

// ---- cards

test('on a card a long name gets smaller, keeps its baseline, is never cut, and below the limit it is reported', () => {
  const design = card([text('n', 5, 5, 20, 12, [{ field: 'nameEn' }], { min: 0.5 })])
  const [short, long, endless] = [
    'Abe',
    'Abdulr',
    'A'.repeat(40),
  ].map(nameEn => words(design, { nameEn }, 'n')) as [TextItem, TextItem, TextItem]
  assert.deepEqual([short.fit, long.fit, endless.fit], ['as designed', 'smaller', 'too long'])
  assert.equal(long.lines[0]!.base, short.lines[0]!.base)
  assert.equal(endless.lines[0]!.text.length, 40)
  near(endless.size, 1.6)
})

test('no name is ever cut, whatever its length and language', () => {
  const design = card([text('n', 5, 5, 40, 12, [{ field: 'nameAr' }], { size: 4 })])
  for (let length = 1; length < 40; length++) {
    const nameAr = Array.from({ length }, (_, i) => 'عبدالرحمن'.slice(0, 2 + (i * 5) % 8)).join(' '), item = words(design, { nameAr }, 'n')
    assert.equal(item.lines.map(line => line.text).join(' '), nameAr)
    if (length < 30) assert.ok(item.lines.every(line => line.w <= 40 + 1e-6 && line.x >= 5 - 1e-6), String(length))
  }
})

test('nothing on a card is printed smaller than 1.6 mm', () => {
  const small = words(card([text('t', 5, 5, 10, 3, ['a very long job title in one line'], { size: 2, min: 0.1 })]), {}, 't')
  assert.deepEqual([small.size, small.fit], [1.6, 'too long'])
})

test('Arabic is set larger, on the same baseline, and without letter spacing', () => {
  const design = card([
    text('ar', 5, 5, 60, 12, [{ field: 'nameAr' }], { face: 'name', spacing: 0.1 }),
    text('en', 5, 5, 60, 12, [{ field: 'nameEn' }], { face: 'name', spacing: 0.1 }),
  ])
  const who = { nameAr: 'هدى', nameEn: 'Huda' }, ar = words(design, who, 'ar'), en = words(design, who, 'en')
  near(ar.size / en.size, 1.14)
  assert.equal(ar.lines[0]!.base, en.lines[0]!.base)
  assert.deepEqual([ar.spacing, en.spacing], [0, 0.1])
  near(en.lines[0]!.w, 4 * 5 + 3 * 1)
  assert.deepEqual([ar.align, en.align], ['right', 'left'])
})

test('two lines are about equally long, so no word stands alone, and large words get a little smaller before a line ends with «في»', () => {
  const [a, b] = words(card([text('t', 5, 5, 60, 20, ['Installation and Maintenance Supervisor'], { size: 5 })]), {}, 't').lines
  assert.ok(Math.min(a!.w, b!.w) > Math.max(a!.w, b!.w) * 0.6)
  // Room for 16 letters in a line, but not for 17
  const large = words(card([text('t', 5, 5, 40, 30, ['كل عام ووطننا في عز وأمان ورخاء'], { face: 'poster', size: 4.25 })]), {}, 't')
  assert.deepEqual(large.lines.map(line => line.text), ['كل عام ووطننا', 'في عز وأمان ورخاء'])
  assert.ok(large.size < large.full && large.size > large.full * 0.95)
})

test('a stack closes the gap of a missing line and stays at the top, in the middle or at the bottom', () => {
  const lines = [
    text('a', 5, 10, 60, 10, [{ field: 'nameAr' }], { stack: 's', size: 5 }),
    text('b', 5, 20, 60, 10, [{ field: 'nameEn' }], { stack: 's', size: 5 }),
    text('c', 5, 30, 60, 10, ['x'], { stack: 's', size: 5 }),
  ]
  const y = (stays: 'top' | 'middle' | 'bottom') => ['b', 'c'].map(id => part(card(lines, { s: stays }), { nameEn: 'Huda' }, id).box.y)
  assert.deepEqual(y('top'), [10, 20])
  assert.deepEqual(y('middle'), [15, 25])
  assert.deepEqual(y('bottom'), [20, 30])
  assert.equal(part(card(lines), { nameEn: 'Huda' }, 'b').box.y, 10, 'at the top when the look says nothing')
})

test('a name that shrank to two lines stays in its box, so it never runs into the job title', () => {
  const design = card([text('n', 5, 10, 20, 9, [{ field: 'nameEn' }], { size: 4, min: 0.4 }), text('t', 5, 19, 20, 4, ['x'], { size: 3 })])
  for (const nameEn of ['Huda', 'Abdulrahman Abdulaziz', 'Abdulrahman bin Abdulaziz Al-Sharabati']) {
    const { lines, box, size } = words(design, { nameEn }, 'n')
    assert.ok(lines.at(-1)!.base + paper.ink('', '', 0).down * size <= box.y + box.h + 1e-9, nameEn)
    assert.ok(nameEn === 'Huda' || lines.length > 1)
  }
})

// ---- long names

/** What becomes of a name that grows word by word: each way of setting it once, in the order in which they come. */
const ways = (design: Design, word: string, field: 'nameAr' | 'nameEn') => {
  const items = Array.from({ length: 30 }, (_, i) => words(design, { [field]: Array(i + 1).fill(word).join(' ') }, 'n'))
  return { items, seen: [...new Set(items.map(({ lines, fit }) => `${lines.length} ${fit}`))] }
}

test('a long name: a little smaller, then two lines, then smaller again, and too long only when it is hard to read', () => {
  // Room for two lines and not for three
  for (const [field, word, scale, size, h] of [
    ['nameEn', 'Abe', 1, 4, 9],
    ['nameEn', 'Abe', 1, 3.6, 8.5],
    ['nameAr', 'هدى', 1.14, 4, 11.5],
  ] as const) {
    const { items, seen } = ways(card([text('n', 5, 5, 40, h, [{ field }], { face: 'name', size, oneLine: true })]), word, field)
    const least = 2.6 * scale
    assert.deepEqual(seen.slice(0, 5), ['1 as designed', '1 smaller', '2 as designed', '2 smaller', '2 too long'], field)
    for (const { lines, fit, size, full } of items) {
      if (fit !== 'too long') assert.ok(size >= least - 1e-9, `${field}: ${size}`)
      else assert.ok(size < least, `${field}: ${size} can still be read`)
      if (lines.length === 1 && fit === 'smaller') {
        assert.ok(size >= full * 0.66 && size >= least * 1.15 - 1e-9, `${field}: ${size} is broken into two lines instead`)
      }
    }
  }
})

test('a line of a name ends with "bin" only where letters a little smaller do not help', () => {
  const inMail = (w: number, nameEn: string) => words(mail(text('n', 0, 0, w, 20, [{ field: 'nameEn' }])), { nameEn }, 'n')
  const onCard = (w: number, size: number) =>
    words(card([text('n', 5, 5, w, 12, [{ field: 'nameEn' }], { face: 'name', size })]), { nameEn: 'Saad bin Ali Nur' }, 'n')
  const seen = ({ lines, size }: TextItem) => [...lines.map(line => line.text), Number(size.toFixed(1))]
  assert.deepEqual(seen(inMail(91, 'Mohammed bin Majed Al-Khayyat')), ['Mohammed bin Majed', 'Al-Khayyat', 9.5])
  assert.deepEqual(seen(inMail(42, 'Saad bin Ali Nur')), ['Saad bin', 'Ali Nur', 10], 'a quarter smaller would look like another office')
  assert.deepEqual(seen(onCard(17, 4)), ['Saad', 'bin Ali Nur', 3])
  assert.deepEqual(seen(onCard(13.5, 3.3)), ['Saad bin', 'Ali Nur', 3.3], 'smaller letters would be hard to read')
})

test('the reading size is for names on cards and greetings: 2.6 mm and 22 px, and Arabic a little more', () => {
  const smallest = (design: Design, field: string) =>
    Math.min(...ways(design, 'Abe', field as 'nameEn').items.filter(({ fit }) => fit !== 'too long').map(({ size }) => size))
  const greeting = (words: object[], more: object) => dress(
    {
      id: 'g',
      kind: 'greeting',
      w: 1080,
      h: 1080,
      layers: [text('n', 100, 100, 300, 60, words as { field: string }[], { face: 'name', size: 40, ...more })],
    },
    { colour: COLOUR })
  const certificate = dress(
    { id: 'c', kind: 'certificate', w: 297, h: 210, layers: [text('n', 20, 20, 60, 14, [{ field: 'nameEn' }], { size: 10, min: 0.35 })] },
    { colour: COLOUR })
  assert.ok(smallest(greeting([{ field: 'nameEn' }], { min: 0.9 }), 'nameEn') < 23, 'whatever the look says')
  assert.ok(smallest(greeting([{ field: 'nameEn' }], {}), 'nameEn') >= 22)
  const other = words(greeting([{ field: 'titleEn' }], { min: 0.9 }), { titleEn: 'Abe Abe Abe Abe Abe' }, 'n')
  assert.deepEqual([other.fit, other.size > 22], ['too long', true], 'other words keep the limit of the look')
  assert.ok(smallest(certificate, 'nameEn') >= 3.5 - 1e-9, 'a name on a certificate begins large, so it stops earlier')
  const small = words(card([text('n', 5, 5, 40, 4, [{ field: 'nameEn' }], { size: 2 })]), { nameEn: 'Huda' }, 'n')
  assert.equal(small.fit, 'as designed', 'a look may print a name small on purpose')
})

test('a text that had to shrink to two lines stays in its box, with everything that hangs below its last line', () => {
  const design = card([text('t', 5, 5, 20, 7, [{ field: 'titleEn' }], { size: 3 })])
  const [short, long] = ['Nurse', 'Assistant Manager for Sales'].map(titleEn => words(design, { titleEn }, 't')) as [TextItem, TextItem]
  assert.deepEqual([long.lines.length, long.fit], [2, 'smaller'])
  assert.ok(long.lines[1]!.base + paper.ink('', '', 0).down * long.size <= 12 + 1e-9)
  assert.ok(
    long.lines[0]!.base <= short.lines[0]!.base && long.lines[0]!.base >= 5 + long.size - 1e-9,
    'the first line may climb, but not out of the box')
})

test('pictures: a photo fills its frame, a logo is never cropped, a missing one leaves no hole', () => {
  const box = { x: 10, y: 10, w: 20, h: 20 }
  const design = card([
    { id: 'photo', kind: 'picture', from: 'photo', box },
    { id: 'logo', kind: 'picture', from: 'logo', whole: 'center', box },
    { id: 'none', kind: 'shape', fill: '#eeeeee', when: '!photo', box },
  ])
  const photo = part(design, { photo: 'me', logo: 'wide' }, 'photo') as ImageItem
  const logo = part(design, { photo: 'me', logo: 'wide' }, 'logo') as ImageItem
  assert.deepEqual(photo.crop, { x: 0, y: 24, w: 480, h: 480 }) // a fifth of what is cut goes at the top
  assert.deepEqual([logo.box, logo.crop], [{ x: 10, y: 17.5, w: 20, h: 5 }, { x: 0, y: 0, w: 400, h: 100 }])
  const ids = (who: Details) => layout(design, who, paper).items.map(item => item.id)
  assert.deepEqual([ids({ photo: 'me' }), ids({}), ids({ photo: 'gone' })], [['photo'], ['none'], ['none']])
  const thin = { ...paper, picture: () => ({ w: 2000, h: 9 }) }
  const inMail = mail({ id: 'logo', kind: 'picture', from: 'logo', whole: 'start', box: { x: 0, y: 0, w: 100, h: 40 } })
  assert.equal(part(inMail, { logo: 'l' }, 'logo', thin).box.h, 1, 'a logo as thin as a line is still there in a mail')
})

test('a photo of one person can be moved and enlarged, and its frame stays full', () => {
  const design = card([{ id: 'photo', kind: 'picture', from: 'photo', box: { x: 0, y: 0, w: 20, h: 20 } }])
  const crop = (more: object) =>
    (part(design, { photo: 'me' }, 'photo', { ...paper, picture: () => ({ w: 480, h: 600, ...more }) }) as ImageItem).crop
  assert.deepEqual(crop({ middle: { x: 0.5, y: 0.5 } }), { x: 0, y: 60, w: 480, h: 480 })
  assert.deepEqual(crop({ middle: { x: 0, y: 1 }, zoom: 2 }), { x: 0, y: 360, w: 240, h: 240 })
})

test('a logo on a white plate keeps its own colours, everywhere else it takes the colour of the look', () => {
  const look: Look = {
    id: 'l',
    kind: 'card',
    w: 85.6,
    h: 53.98,
    layers: [{ id: 'logo', kind: 'picture', from: 'logo', whole: 'start', ink: 'onBrand', box: { x: 10, y: 10, w: 40, h: 10 } }],
  }
  const items = (plate: boolean) => layout(dress(look, { colour: COLOUR, plate }), { logo: 'wide' }, paper).items
  assert.deepEqual(items(false).map(item => [item.kind, (item as ImageItem).ink]), [['image', '#ffffff']])
  const [ground, logo] = items(true) as [any, ImageItem]
  assert.deepEqual([ground.kind, ground.fill, ground.id, logo.ink], ['shape', '#ffffff', 'logo', undefined])
  assert.ok(ground.box.x < logo.box.x && ground.box.x + ground.box.w > logo.box.x + logo.box.w && ground.box.x + ground.box.w <= 50 + 1e-9)
})

test('a text that no QR code can hold leaves the code out and everything else in place', () => {
  const design = card([
    { id: 'code', kind: 'code', holds: 'contact', color: '#000000', box: { x: 30, y: 9, w: 25, h: 25 } },
    text('n', 5, 40, 40, 8, [{ field: 'nameEn' }]),
  ])
  assert.deepEqual(
    [
      layout(design, { nameEn: 'Huda' }, paper),
      layout(design, { nameEn: 'x'.repeat(2400) }, paper),
    ].map(page => page.items.map(item => item.id)),
    [['code', 'n'], ['n']])
})

test('QR squares are whole printer dots at 300 and 600 dpi', () => {
  const design = card([{ id: 'q', kind: 'code', holds: 'contact', color: '#000000', box: { x: 30.3, y: 9.1, w: 24, h: 24 } }])
  const code = part(design, { nameEn: 'Huda', mobile: '+966522000967' }, 'q') as any, dots = (mm: number) => mm / (25.4 / 300)
  for (const value of [dots(code.step), dots(code.box.x + 3), dots(code.box.y + 3)]) assert.ok(Math.abs(value - Math.round(value)) < 1e-6)
  assert.ok(code.box.w <= 24 && code.box.x >= 30.2)
  const layers = [{ ...design.layers[0]!, box: { x: 7.4, y: 7.4, w: 260, h: 260 } }]
  const greeting = dress({ ...design, kind: 'greeting', w: 1080, h: 1080, layers }, { colour: COLOUR })
  const { step, box } = part(greeting, { nameEn: 'Huda' }, 'q') as any
  assert.ok([step, box.x, box.y, box.w].every(Number.isInteger), 'and whole pixels in a picture for a phone')
})

// ---- languages, and what is there

test('nobody gets a half-empty page', () => {
  assert.equal(versionFor({ nameAr: 'هدى', nameEn: 'Huda' }), 'both')
  assert.equal(versionFor({ nameAr: 'هدى' }), 'ar')
  assert.equal(versionFor({ nameEn: 'Huda', version: 'ar' }), 'en')
  assert.equal(versionFor({ nameAr: 'هدى', nameEn: 'Huda', version: 'ar' }), 'ar')
})

test('each person gets the languages that fit: of the office, of the person, and never one without a name', () => {
  const layers = [
    text('nameAr', 5, 5, 60, 8, [{ field: 'nameAr' }], { when: '!en' }),
    text('nameEn', 5, 5, 60, 8, [{ field: 'nameEn' }], { when: 'en' }),
    text('two', 5, 20, 60, 8, ['x'], { when: 'both' }),
  ]
  const ids = (who: Details, version: 'both' | 'ar' | 'en' = 'both') =>
    layout({ ...card(layers), version }, who, paper).items.map(item => item.id)
  const full = { nameAr: 'شفيق', nameEn: 'Shafiq' }
  assert.deepEqual([ids({ nameEn: 'Shafiq' }), ids({ nameAr: 'شفيق' }), ids(full)], [['nameEn'], ['nameAr'], ['nameAr', 'two']])
  assert.deepEqual(
    [ids(full, 'ar'), ids(full, 'en'), ids({ nameEn: 'Shafiq' }, 'ar'), ids({ ...full, version: 'en' }, 'ar')],
    [['nameAr'], ['nameEn'], ['nameEn'], ['nameEn']])
})

test('the English page is the Arabic one from the other side', () => {
  const made = bySide(85.6, '', [5, 5, 40, 12], (when, [x, y, w, h]) => text('n', x, y, w, h, ['x'], { when }))
  assert.deepEqual(made.map(layer => [layer.when!.trim(), Math.round(layer.box.x * 100) / 100]), [['!en', 5], ['en', 40.6]])
})

test('a layer can carry the web address of another field', () => {
  const page = layout(
    mail(text('office', 0, 0, 200, 20, [{ field: 'officeEn' }], { link: 'web' })),
    detailsOf({ id: '1', nameEn: 'A' }, { officeEn: 'Ghaima Shades', web: 'example.com' }),
    paper)
  assert.equal((page.items[0] as TextItem).link, 'https://example.com')
  assert.match((signatureOf(page, () => '') as { html: string }).html, /<a href="https:\/\/example\.com"[^>]*>Ghaima Shades<\/a>/)
})

test('hidden parts leave no trace, a hidden photo counts as none, and the look itself is never touched', () => {
  const look: Look = {
    id: 'l',
    kind: 'card',
    w: 85.6,
    h: 53.98,
    layers: [
      text('m', 5, 5, 40, 12, ['Mobile ', { field: 'mobile' }], { color: 'brandText' }),
      text('n', 5, 20, 40, 12, [{ field: 'nameEn' }], { color: 'ink' }),
      { id: 'photo', kind: 'picture', from: 'photo', box: { x: 0, y: 0, w: 9, h: 9 } },
      { id: 'tile', kind: 'shape', fill: 'tint', when: '!photo', box: { x: 0, y: 0, w: 9, h: 9 } },
    ],
  }
  const before = JSON.stringify(look)
  const design = dress(look, {
    colour: COLOUR,
    changes: { m: { hidden: true }, photo: { hidden: true }, n: { scale: 0.5, dx: 4, color: 'brandText' } },
  })
  const page = layout(design, { mobile: '+966', nameEn: 'Huda', photo: 'me' }, paper), name = page.items[0] as TextItem
  assert.deepEqual(page.items.map(item => item.id), ['n', 'tile'])
  assert.deepEqual([name.size, name.box.x, name.color], [5, 9, COLOUR])
  assert.equal(JSON.stringify(look), before)
})

test('what a look prints: names in parts count as names, and what is hidden or in another language does not count', () => {
  const look = card([
    text('a', 0, 0, 9, 9, ['Dr. ', { field: 'firstEn' }]),
    text('b', 0, 9, 9, 9, [{ field: 'email' }, { field: 'web' }], { hidden: true }),
    text('c', 0, 9, 9, 9, [{ field: 'titleAr' }], { when: 'ar' }),
    { id: 'p', kind: 'picture', from: 'photo', box: { x: 0, y: 0, w: 9, h: 9 } },
  ])
  assert.deepEqual(fieldsIn([look]), ['nameEn', 'photo'])
  assert.deepEqual(fieldsIn([{ ...look, version: 'ar' }]), ['nameEn', 'titleAr', 'photo'])
  assert.deepEqual(
    fieldsIn([card([{ id: 'c', kind: 'code', holds: 'contact', color: '#000000', box: { x: 0, y: 0, w: 9, h: 9 } }])]),
    ['nameAr', 'nameEn', 'titleAr', 'titleEn', 'mobile', 'phone', 'email'])
  const address = ['https://', { field: 'web' }, '/', { field: 'number' }] as const
  assert.deepEqual(
    fieldsIn([card([{ id: 'c', kind: 'code', holds: [...address], color: '#000000', box: { x: 0, y: 0, w: 9, h: 9 } }])]),
    ['number'],
    'an address in a code: the web address belongs to the office')
})

test('"Smaller letters" for one person: the name stays on one line of the card, and everybody else keeps the look', () => {
  const design = card([text('nameEn', 5, 5, 40, 14, [{ field: 'nameEn' }], { size: 5 })]), long = 'Abdulrahman bin Abdulaziz Al-Sharabati'
  const lines = (smaller: boolean) => words(forPerson(design, { id: 'p1', smaller }), { nameEn: long }, 'nameEn').lines.length
  assert.deepEqual([lines(false), lines(true)], [2, 1])
  assert.equal(forPerson(design, { id: 'p2' }), design)
})

test('every table of a real page is whole pixels', () => {
  const page = layout(
    mail(text('a', 0, 0, 90, 20, [{ field: 'nameAr' }]), text('b', 110, 0, 90, 20, ['y'])),
    { nameAr: 'عبد الرحمن بن صالح الحمدان' },
    paper)
  assert.ok(!('clash' in cut(page)) && page.items.every(({ box }) => [box.x, box.y, box.w, box.h].every(Number.isInteger)))
})

test('a long name on a card pushes down what hangs below it, in both columns alike, and a short one leaves no gap', () => {
  const rest = (lang: 'Ar' | 'En', x: number) => text(`rest${lang}`, x, 20, 20, 14, [{ field: `rest${lang}` }], { face: 'name', size: 4, stack: 'who', grows: true })
  const title = (lang: 'Ar' | 'En', x: number) => text(`title${lang}`, x, 35, 20, 6, [{ field: `title${lang}` }], { size: 2.4, stack: 'who' })
  const design = card([rest('Ar', 4), rest('En', 44), title('Ar', 4), title('En', 44)])
  const placesOf = (restAr: string, restEn: string) => {
    const page = layout(design, { nameAr: 'هدى', nameEn: 'Huda', titleAr: 'محاسبة', titleEn: 'Accountant', restAr, restEn }, paper)
    return Object.fromEntries(textsOf(page).map(({ id, lines, size }) => [id, { lines: lines.length, first: lines[0]!.base, last: lines.at(-1)!.base, size }]))
  }
  const short = placesOf('الوراق', 'Al-Warraq'), long = placesOf('الوراق', 'bin Abdulaziz Abdulrahman Al-Khayyat')
  assert.deepEqual([short.restEn!.lines, short.restEn!.first, long.restEn!.first], [1, 24, 24], 'the name itself stays where it is')
  assert.ok(long.restEn!.lines > 1)
  const gap = ({ restAr, restEn, titleEn }: typeof short) => titleEn!.first - Math.max(...[restAr!, restEn!].map(({ last, size }) => last + 0.3 * size))
  assert.ok(Math.abs(gap(short) - gap(long)) < 1e-9 && gap(short) < 5, `${gap(short)} and ${gap(long)}`)
  for (const all of [short, long]) assert.equal(all.titleAr!.first, all.titleEn!.first, 'both languages stay on one line')
})
