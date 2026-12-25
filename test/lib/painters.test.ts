// What leaves the tool: the table for mails, the drawing on a canvas, the QR code, PNG and PDF. And typed text stays text in all of them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inflateSync } from 'node:zlib'
import { VISITOR } from './examples/look.ts'
import { paint } from '../../src/lib/canvas.ts'
import { contactCard } from '../../src/lib/contact.ts'
import type { Design } from '../../src/lib/design.ts'
import { html, jsonForScript, linkFor } from '../../src/lib/html.ts'
import { layout } from '../../src/lib/layout.ts'
import { PdfWriter } from '../../src/lib/pdf.ts'
import { detailsOf, type Details } from '../../src/lib/person.ts'
import { pixelsOf, withResolution } from '../../src/lib/png.ts'
import { qr } from '../../src/lib/qr.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../../src/lib/sample.ts'
import { outlookFile, signatureOf, type Signature } from '../../src/lib/signature.ts'
import { cut, type Cell } from '../../src/lib/table.ts'
import { crc32, join } from '../../src/lib/zip.ts'
import { card, dressed, each, EVERYONE, mail, PAGES, paper, record, text, textsOf, titleOf } from './kit.ts'

const signature = (design: Design, who: Details = {}) =>
  signatureOf(layout(design, who, paper), picture => `${picture.src}.png`) as Signature

// ---- the table for mails

test('the table names the two layers that stand in each other’s way', () => {
  assert.deepEqual(cut(layout(mail(text('a', 0, 0, 120, 20, ['x']), text('b', 100, 10, 100, 20, ['y'])), {}, paper)), { clash: ['a', 'b'] })
})

test('the cells of the table cover the page exactly', () => {
  const area = (cell: Cell): number => {
    const inner = cell.rows ?? cell.columns
    return inner ? inner.reduce((sum, one) => sum + area(one), 0) : cell.box.w * cell.box.h
  }
  const small = layout(mail(text('a', 0, 0, 90, 20, ['x']), text('b', 110, 0, 90, 20, ['y']), text('c', 0, 30, 200, 20, ['z'])), {}, paper)
  assert.equal(area(cut(small) as Cell), small.w * small.h)
  for (const look of PAGES.filter(({ kind }) => kind === 'signature')) {
    for (const { page, title } of each(look, {}, EVERYONE.slice(0, 3))) assert.equal(area(cut(page) as Cell), page.w * page.h, title)
  }
})

test('a phone number keeps its order in the mail and on the canvas', () => {
  const who = detailsOf({ id: '1', phone: '+966 00 555 0142' })
  const design = mail(text('p', 0, 0, 200, 20, ['هاتف ', { field: 'phone' }]))
  const [item] = layout(design, who, paper).items
  assert.match(signature(design, who).html, /هاتف \u200F<span dir="ltr">\+966\u00A000\u00A0555\u00A00142<\/span>\u200F/)
  assert.equal(item?.kind === 'text' && item.lines[0]!.text, 'هاتف \u200F\u202A+966\u00A000\u00A0555\u00A00142\u202C\u200F')
  assert.equal(signature(design, who).text, 'هاتف +966 00 555 0142\n')
})

test('the mail keeps to the rules that every program understands', () => {
  const design = mail(
    { id: 'back', kind: 'shape', fill: '#d6e2f5', box: { x: 0, y: 0, w: 200, h: 80 }, stretch: true },
    { id: 'logo', kind: 'picture', from: 'logo', whole: 'start', box: { x: 0, y: 0, w: 60, h: 40 } },
    text('name', 70, 0, 130, 20, [{ field: 'nameAr' }], { face: 'mailStrong' }),
    text('mail', 70, 20, 130, 20, [{ field: 'email' }]),
    text('web', 70, 40, 130, 20, [{ field: 'web' }]))
  const { html: code, length } = signature(
    design,
    detailsOf(
      { id: '1', nameAr: 'عبد الرحمن بن صالح الحمدان', email: 'a@example.com' },
      { officeEn: 'Ghaima "Shades"', logo: 'wide', web: 'www.example.com' }))
  assert.equal(length, 'fine')
  keepsTheRules(code)
  assert.match(code, /<img src="wide.png" width="60" height="15" alt="Ghaima &quot;Shades&quot;" border="0" style="display:block"/)
  assert.match(code, /href="mailto:a@example.com"/)
  assert.match(code, /href="https:\/\/www.example.com"/)
  assert.ok(outlookFile(signature(design), '<b>').includes('<title>&lt;b&gt;</title>'))
})
test('and so does every signature that the tool offers', () => {
  for (const look of PAGES.filter(({ kind }) => kind === 'signature')) {
    for (const { page } of each(look, {}, [EVERYONE[1]!, EVERYONE[8]!, EVERYONE[28]!])) {
      keepsTheRules((signatureOf(page, picture => `${picture.src}.png`) as Signature).html)
    }
  }
})
function keepsTheRules(code: string): void {
  const tags = [...code.matchAll(/<([a-z]+)([^>]*)>/g)]
  assert.deepEqual([...new Set(tags.map(tag => tag[1]))].filter(tag => !['a', 'br', 'img', 'span', 'table', 'td', 'tr'].includes(tag!)), [])
  for (const [, tag, attributes] of tags) {
    if (tag === 'table') assert.match(attributes!, /cellpadding="0" cellspacing="0" border="0" dir="ltr" width="\d+"/)
    if (tag === 'img') assert.match(attributes!, /^ src="[^"]+" width="\d+" height="\d+" alt="[^"]+" border="0" style="display:block"$/)
    if (tag === 'td') assert.ok(!/width="\d*\.\d|height="\d*\.\d/.test(attributes!), 'whole pixels only')
  }
  assert.ok(!/position|float|flex|grid|rgba?\(|transform|margin|background-image|class=|<style|<div|<bdi|letter-spacing/.test(code))
}

test('typed text never becomes code: not in a mail, a link, a script, a contact or a formula', () => {
  for (const evil of [
    '<img src=x onerror=alert(1)>', '"><script>alert(1)</script>', "' onmouseover='x", '&lt;b&gt;', '</td></table><h1>',
    '<script>"&',
  ]) {
    const code = signature(mail(text('n', 0, 0, 200, 20, [{ field: 'nameEn' }])), detailsOf({ id: '1', nameEn: evil })).html
    const tags = new Set([...code.matchAll(/<\/?([a-z\d]+)/gi)].map(([, tag]) => tag!))
    assert.deepEqual([...tags].filter(tag => !['table', 'tr', 'td', 'br'].includes(tag)), [])
    assert.ok(!jsonForScript({ evil }).includes('<'))
    assert.deepEqual(JSON.parse(jsonForScript({ evil })), { evil })
  }
  for (const bad of [
    'javascript:alert(1)', 'data:text/html,x', 'x@y.com?cc=z@y.com', 'http://example.com', 'https://a.com/"onclick="x', 'tel:1',
  ]) {
    assert.equal(linkFor(bad), undefined, bad)
  }
  assert.equal(linkFor('+966 00 555 0142'), 'tel:+966005550142')
  assert.equal(linkFor('9200 12345', true), 'tel:920012345')
  assert.equal(linkFor('www.example.com'), 'https://www.example.com')
  assert.equal(linkFor('https://example.com/about'), 'https://example.com/about')
  assert.equal(String(html`<b>${'<i>'}</b>${[html`<u>${1}</u>`]}`), '<b>&lt;i&gt;</b><u>1</u>')
  const contact = contactCard(detailsOf({ id: '1', nameEn: 'Huda; Al\\Warraq, "X"\nEND:VCARD', email: 'h@example.com' }))
  assert.equal(contact.split('\r\n').filter(line => line === 'END:VCARD').length, 1)
  assert.match(contact, /FN:Huda\\; Al\\\\Warraq\\, "X" END:VCARD\r\n/)
})

// ---- the canvas

test('screen and print are the same drawing: every point moves by the same factor', () => {
  const design = card([
    { id: 'b', kind: 'shape', fill: '#112233', radius: 2, box: { x: -3, y: -3, w: 91.6, h: 59.98 } },
    { id: 'p', kind: 'picture', from: 'photo', box: { x: 30.8, y: 16, w: 24, h: 41 } },
    { id: 'q', kind: 'code', holds: 'contact', color: '#000000', box: { x: 32.3, y: 9.1, w: 21, h: 21 } },
    text('n', 5, 5, 40, 12, [{ field: 'nameAr' }]),
  ])
  const pages = [
    layout(design, detailsOf({ id: '1', nameAr: 'هدى الوراق', photo: 'me' }), paper),
    ...[VISITOR, ...PAGES].map(look =>
      layout(dressed(look), detailsOf({ ...SAMPLE_PEOPLE[1]!, photo: 'p' }, { ...SAMPLE_OFFICE, logo: 'l' }), paper)),
  ]
  for (const [i, page] of pages.entries()) {
    const [screen, print] = [1, 600 / 25.4].map(scale => {
      const { pen, calls } = record()
      paint(page, pen, { scale, picture: name => name })
      return calls
    }) as [ReturnType<typeof record>['calls'], ReturnType<typeof record>['calls']]
    assert.ok(screen.length > 5 && screen.length === print.length)
    screen.forEach(({ name, numbers, other }, n) => {
      const twin = print[n]!, title = `${i ? titleOf([VISITOR, ...PAGES][i - 1]!) : 'a small card'}: ${name}`
      assert.equal(name, twin.name, title)
      assert.deepEqual(other, twin.other, title) // the words, the font, the colours, and which part of the photo
      numbers.forEach((number, k) =>
        assert.ok(
          Math.abs(number * (600 / 25.4) - twin.numbers[k]!) < 1e-6 * Math.max(1, Math.abs(twin.numbers[k]!)),
          `${title} ${number}`))
    })
  }
})

test('every line is written in one piece, exactly where the layout has put it', () => {
  // In two pieces, the Arabic letters at the seam would not be joined.
  const place = (words: unknown, x: number, y: number) => [words, x.toFixed(6), y.toFixed(6)]
  for (const look of PAGES) {
    const page = layout(dressed(look), detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), paper), { pen, calls } = record()
    paint(page, pen, { scale: 2, picture: name => name })
    assert.deepEqual(
      calls.filter(({ name }) => name === 'fillText').map(({ numbers, other }) => place(other[0], numbers[0]!, numbers[1]!)),
      textsOf(page).flatMap(({ lines }) => lines.map(({ text, x, base }) => place(text, 2 * (x + page.bleed), 2 * (base + page.bleed)))),
      titleOf(look))
  }
})

test('wide letters stand where a browser puts them, also those that a font sets closer together', () => {
  const widthOf = (line: string) => line.length / 2 - (line.includes('TO') ? 0.1 : 0), { pen, calls } = record(widthOf)
  const page = layout(card([text('t', 5, 5, 60, 12, ['TOP'], { size: 10, spacing: 0.2 })]), {}, { ...paper, width: widthOf })
  const [line] = textsOf(page)[0]!.lines
  paint(page, pen, { scale: 1, picture: () => undefined })
  const size = textsOf(page)[0]!.size
  const places = calls
    .filter(({ name }) => name === 'fillText')
    .map(({ numbers, other }) => [other[0], Math.round(100 * (numbers[0]! - page.bleed - line!.x) / size)])
  assert.deepEqual(places, [['T', 0], ['O', 60], ['P', 130]])
  assert.equal(Math.round((100 * line!.w) / size), 180) // three letters, one close pair, two gaps
})

test('a colour that fades, a line and a pale drawing reach the canvas', () => {
  const { pen, calls } = record()
  const page = layout(card([
    { id: 'sky', kind: 'shape', fill: '#112233', to: '#445566', box: { x: 0, y: 0, w: 80, h: 40 } },
    {
      id: 'star',
      kind: 'outline',
      view: { w: 10, h: 10 },
      opacity: 0.2,
      box: { x: 5, y: 5, w: 20, h: 40 },
      marks: [{ d: 'M0 0L5 0', line: '#778899', width: 2, round: true }],
    },
  ]), {}, paper)
  paint(page, pen, { scale: 2, picture: () => undefined })
  const has = (name: string, numbers: number[], ...other: unknown[]) =>
    assert.ok(
      calls.some(call => JSON.stringify(call) === JSON.stringify({ name, numbers, other })),
      `${name} ${numbers} ${JSON.stringify(other)}\n${JSON.stringify(calls)}`)
  has('gradient', [6, 6, 6, 86], [[0, '#112233'], [1, '#445566']])
  has('moveTo', [16, 16])
  has('lineTo', [36, 16])
  assert.deepEqual(calls.filter(({ name }) => name === 'stroke').map(({ other }) => other), [['#778899', 'round']])
})

test('QR codes: the smallest size that holds the text, and a pattern that two readers have read', () => {
  assert.deepEqual(
    ['1', 'https://example.com', 'هدى الحربي '.repeat(4), 'x'.repeat(2331)].map(words => qr(words)!.length),
    [21, 25, 37, 177])
  assert.equal(qr('x'.repeat(2332)), undefined)
  const rows = qr('هدى https://example.com')!.map(row => row.map(dark => (dark ? 1 : 0)).join(''))
  assert.equal(crc32(new TextEncoder().encode(rows.join('\n'))), 1250244505) // read by Vision and by Core Image, two readers of Apple
})

test('a code stands in the middle of a white field, four squares away from every edge', () => {
  const design = card([{ id: 'q', kind: 'code', holds: 'contact', color: '#112233', box: { x: 10, y: 10, w: 30, h: 30 } }])
  const page = layout(design, detailsOf({ id: '1', nameEn: 'Huda' }), paper), { pen, calls } = record(), [code] = page.items
  assert.ok(code?.kind === 'code')
  paint(page, pen, { scale: 1, picture: () => undefined })
  const boxes = (kind: string) => calls.filter(({ name }) => name === kind).map(({ numbers }) => numbers), [field] = boxes('roundRect')
  const near = (is: number, wanted: number) => assert.ok(Math.abs(is - wanted) < 1e-9, `${is}, not ${wanted}`)
  assert.deepEqual(calls.find(({ name }) => name === 'fill')!.other, ['#ffffff', 1])
  assert.deepEqual(field, [code.box.x + page.bleed, code.box.y + page.bleed, code.box.w, code.box.h, 0])
  for (const [from, size] of [[0, 2], [1, 3]] as const) {
    near(Math.min(...boxes('rect').map(square => square[from]!)), field![from]! + 4 * code.step)
    near(Math.max(...boxes('rect').map(square => square[from]! + square[size]!)), field![from]! + field![size]! - 4 * code.step)
  }
})

// ---- the files

const onePixelPng = (colours: number) => {
  const chunk = (type: string, data: number[]) => {
    const body = Uint8Array.from([...Buffer.from(type), ...data]), out = new Uint8Array(body.length + 8), view = new DataView(out.buffer)
    view.setUint32(0, data.length)
    out.set(body, 4)
    view.setUint32(body.length + 4, crc32(body))
    return out
  }
  return join([
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, 8, colours, 0, 0, 0]),
    chunk('pHYs', [0, 0, 0, 1, 0, 0, 0, 1, 0]),
    chunk('IDAT', [120, 156, 99, 248, 207, 192, 0, 0, 3, 1, 1, 0]),
    chunk('IEND', []),
  ])
}

test('PNG: the resolution is written once, in dots per metre', () => {
  const png = Buffer.from(withResolution(onePixelPng(2), 600)), at = png.indexOf('pHYs')
  assert.equal(png.readUInt32BE(at + 4), 23622)
  assert.equal(png[at + 12], 1)
  assert.equal(png.indexOf('pHYs', at + 4), -1)
  assert.ok(png.indexOf('sRGB') > 0 && at < png.indexOf('IDAT'))
  assert.equal(pixelsOf(onePixelPng(2))?.w, 1)
  assert.equal(pixelsOf(onePixelPng(6)), undefined)
  assert.throws(() => withResolution(new Uint8Array(100), 600), /not a PNG/)
})

test('PDF: exact boxes in points, a shared back side, and an index that points to the right places', async () => {
  const pdf = new PdfWriter('بطاقات الموظفين'), back = { w: 1, h: 1, rgb: Uint8Array.of(1, 2, 3) }
  for (const picture of [onePixelPng(2), back, onePixelPng(2), back]) await pdf.add({ w: 85.6, h: 53.98, bleed: 3, picture })
  const file = Buffer.from(await pdf.finish().arrayBuffer()).toString('latin1')
  assert.equal(file.match(/\/Subtype\/Image/g)!.length, 3)
  assert.equal(file.match(/\/MediaBox\[0 0 259\.6535 170\.022\]/g)!.length, 4)
  assert.equal(file.match(/\/TrimBox\[8\.5039 8\.5039 251\.1496 161\.5181\]/g)!.length, 4)
  const index = Number(/startxref\n(\d+)/.exec(file)![1])
  const rows = file.slice(index).split('\n').slice(3)
  const count = Number(/^0 (\d+)/m.exec(file.slice(index))![1])
  assert.ok(file.startsWith('xref', index))
  for (let i = 1; i < count; i++) assert.ok(file.startsWith(`${i} 0 obj`, Number(rows[i - 1]!.slice(0, 10))), String(i))
  assert.ok(file.includes('/Title<FEFF0628'))
  const stream = /\/Width 1\/Height 1.*?\/FlateDecode\/Length (\d+)>>\nstream\n/s.exec(file)!, from = stream.index + stream[0].length
  assert.deepEqual([...inflateSync(Buffer.from(file.slice(from, from + Number(stream[1])), 'latin1'))], [1, 2, 3])
  await assert.rejects(new PdfWriter('x').add({ w: 9, h: 9, bleed: 0, picture: onePixelPng(6) }), /without transparency/)
})
