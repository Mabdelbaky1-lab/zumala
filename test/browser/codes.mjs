// The QR codes on the cards, as they come out of a printer: every code is read from the finished picture at 300 dots per inch, square by
// square and by the reader of the browser. And the print file: which back belongs to whom, and how large it is.
//   node test/browser/codes.mjs
import assert from 'node:assert/strict'
import { inflateSync } from 'node:zlib'
import { FINEST } from '../../src/lib/page.ts'
import { crc32, openZip } from '../../src/lib/zip.ts'
import { chrome } from '../../tools/chrome.mjs'
import { unfilter } from '../../tools/pixels.mjs'
import { readCode } from '../lib/read-code.ts'
import { askedNobody, openProof } from './open.mjs'

const PEOPLE = 30, MM = 600 / 25.4 // dots of the print file in one mm

/** The pictures of a print file in the order of its pages, as they lie in it. */
function picturesIn(pdf) {
  const text = pdf.toString('latin1'), objects = new Map([...text.matchAll(/(?:^|\n)(\d+) 0 obj\n/g)].map(({ 0: head, 1: id, index }) => [id, index + head.length]))
  const headOf = id => text.slice(objects.get(id), text.indexOf('>>', objects.get(id)) + 2)
  const list = [.../\/Type\/Pages\/Count \d+\/Kids\[([^\]]*)/.exec(text)[1].matchAll(/(\d+) 0 R/g)].map(([, page]) => page)
  return list.map(page => {
    const [, id] = /\/P (\d+) 0 R/.exec(text.slice(objects.get(page), text.indexOf('endobj', objects.get(page))))
    const [, w, h] = /\/Width (\d+)\/Height (\d+)/.exec(headOf(id)).map(Number)
    const start = text.indexOf('stream\n', objects.get(id)) + 7, [, length] = /\/Length (\d+)/.exec(text.slice(objects.get(id), start))
    return { id, w, h, packed: pdf.subarray(start, start + Number(length)) }
  })
}

function codeIn({ w, h, packed }, { x, y, step, across }) {
  const pixels = unfilter(inflateSync(packed), w, h, 3), at = (from, n) => Math.floor((from + (n + 4.5) * step) * MM)
  return readCode(Array.from({ length: across }, (_, r) => Array.from({ length: across }, (_, c) => pixels[3 * (at(y, r) * w + at(x, c))] < 128)))
}

const browser = await chrome()
try {
  const { page } = await openProof(browser), backs = await page.run('proof.codeBacks()'), canRead = await page.run('proof.canRead()')
  let read = 0, finest = Infinity
  for (const [i, back] of backs.entries()) {
    const seen = await page.run(`proof.readBacks(${i})`)
    assert.equal(seen.length, back.includes('contact') ? PEOPLE + 1 : 1, back)
    for (const { person, wanted, squares, browser, step } of seen) {
      assert.equal(squares, wanted, `${back}, ${person}: square by square`)
      if (canRead) assert.equal(browser, wanted, `${back}, ${person}: the reader of the browser`)
      // In Arabic one name of the office is too long for any code of this size. The page says so, and offers a shorter name.
      if (!/ ar$/.test(back)) assert.ok(step >= FINEST, `${back}, ${person}: ${step} mm`)
      read++
      finest = Math.min(finest, step)
    }
  }
  console.log(`${read} codes on ${backs.length} backs, read from the picture at 300 dpi: square by square${canRead ? ' and by the browser' : '. This computer brings no reader for the browser'}.`)

  // The test of the test. A phone repairs a code that has lost one row, and so does the browser, so for that one a whole corner is gone.
  for (const [i, back] of backs.entries()) {
    for (const { squares } of await page.run(`proof.readBacks(${i}, 'row')`)) assert.equal(squares, undefined, `${back}: a row was painted over`)
    if (!canRead) continue
    for (const { browser } of await page.run(`proof.readBacks(${i}, 'corner')`)) assert.equal(browser, undefined, `${back}: a corner was painted over`)
  }
  console.log(`The same codes were not read square by square with one row painted over${canRead ? ', and not by the browser with a corner painted over' : ''}.`)

  const own = await page.run("proof.printFile('contact')"), shared = await page.run('proof.printFile()')
  const pages = picturesIn(Buffer.from(own.file, 'base64')), once = picturesIn(Buffer.from(shared.file, 'base64'))
  assert.equal(pages.length, 2 * PEOPLE)
  for (let n = 1; n <= PEOPLE; n++) {
    const [front, back] = [pages[2 * n - 2], pages[2 * n - 1]]
    assert.equal(crc32(front.packed), own.fronts[n - 1], `page ${2 * n - 1} is the front of person ${n}`)
    assert.equal(codeIn(back, own.codes[n - 1]), own.contacts[n - 1], `page ${2 * n} is the back of the same person`)
  }
  assert.equal(new Set(own.fronts).size, PEOPLE, 'no two fronts are the same, so the order means something')
  assert.deepEqual([pages, once].map(all => new Set(all.map(({ id }) => id)).size), [2 * PEOPLE, PEOPLE + 1], 'a back without a contact is in the file once')
  for (const { size, said } of [own, shared]) assert.ok(Math.abs(said / size - 1) < 0.15, `the page says ${said}, the file has ${size}`)
  const kilobytes = ({ size }) => `${Math.round(size / 1024)} KB`
  console.log(`The print file with contacts: ${pages.length} pages, each back behind its front, ${kilobytes(own)}. With one back for all: ${kilobytes(shared)}.`)

  const name = '0102 Huda Al-Warraq هدى الوراق', namesIn = async code => openZip(Buffer.from(await page.run(`proof.savedCards(${code})`), 'base64')).names
  assert.deepEqual(await namesIn("'contact'"), [`${name}.png`, `${name} - الظهر.png`, `${name} 2.png`, `${name} 2 - الظهر.png`], 'each back beside its front')
  assert.deepEqual(await namesIn("'web'"), [`${name}.png`, `${name} 2.png`, 'بطاقة الموظف - الظهر.png'], 'one back for both')
  assert.deepEqual(page.log, [])
  askedNobody(page)
} finally { await browser.close() }
