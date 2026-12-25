// The Arabic proof. Everything that Zumala makes shows each line of text at the same place and in the same order: the
// screen, the mail, the picture and the PDF. The judge is the browser itself: it sets every line a second time, as normal
// text of a page. Then the ink of both is compared.
//   node test/browser/agree.mjs                      in Chrome, all pieces
//   node test/browser/agree.mjs webkit               in the engine of Safari, on a Mac
//   node test/browser/agree.mjs card letters         only these kinds, also behind "webkit"
import assert from 'node:assert/strict'
import { inflateSync } from 'node:zlib'
import { chrome } from '../../tools/chrome.mjs'
import { compare, difference, inkOf, readPng, unfilter } from '../../tools/pixels.mjs'
import { webkit } from '../../tools/webkit.mjs'
import { askedNobody, openProof } from './open.mjs'

const ALIKE = 0.95     // of 1: the same pattern of ink. Lines in a wrong order stay below 0.8.
const TINY = 0.9       // letters of less than 10 points on the screen are only a few grey points each
const SMALL = { card: 10, certificate: 4, poster: 3, greeting: 0.5 } // points on the screen for one unit of the page
const SAMPLE = {
  people: 30, photos: 29, home: 'SA', count: 6, leftOut: [], unsure: [], same: true,
  problems: [
    'all phone.example?', 'p7 photo.missing', 'p9 name.ar.missing', 'p12 phone.short', 'p18 number.twice', 'p19 number.twice',
    'p25 photo.small', 'p29 name.long',
  ],
}

const wanted = process.argv.slice(2)
const safari = wanted.includes('webkit')
const only = wanted.filter(word => word !== 'webkit')
const begin = Date.now()
const problems = []
// So much of the ink of a word may differ. Safari puts each letter on a whole pixel, and one that lies between two may take the
// other one.
const LETTERS = safari ? 0.02 : 0.01
const outputs = new Map(), letters = { words: 0, most: 0 }, mistakes = { apart: { count: 0, found: 0 }, unmarked: { count: 0, found: 0 } }
const browser = safari ? await webkit() : await chrome()
let page
try {
  const opened = await openProof(browser)
  page = opened.page
  assert.deepEqual(opened.sample, SAMPLE, 'the sample list, pasted from Excel, has exactly its six mistakes')
  for (const i of (await page.run('proof.cases()')).keys()) {
    const about = await page.run(`proof.describe(${i})`), { kind, name, lines } = about
    if (only.length && !only.includes(kind)) continue
    for (const { outside, text } of lines) if (outside) problems.push(`${name}: "${text}" leaves its place`)
    await (kind === 'letters' ? checkLetters : kind === 'signature' ? checkSignature : checkPrint)(i, about)
  }
  assert.deepEqual(page.log, [], 'something was written to the console')
  askedNobody(page)
} finally { await browser.close() }

const row = (name, count, what, ...more) =>
  console.log([`  ${name}`.padEnd(28), `${count.toLocaleString('en')} ${what}`.padStart(12), ...more].join('   '))
console.log('Every line stands where the browser itself puts it (alike: 0.95 of 1 or more, moved: 1 pixel or less)')
for (const [output, { pages, lines, alike, moved }] of outputs) {
  if (lines) row(output, lines, 'lines', `alike ${alike.toFixed(3)} or more, moved ${moved.toFixed(1)} or less`)
  else row(output, pages, 'pages', 'the same pixels as the PNG')
}
if (letters.words) {
  row('letters', letters.words, 'words', `at most ${(100 * letters.most).toFixed(2)} % of the ink differs (allowed: ${100 * LETTERS} %)`)
}
console.log('The same check on mistakes that were made on purpose')
for (const [name, what, { count, found }] of [
  ['letters taken apart', 'words', mistakes.apart],
  ['numbers without marks', 'lines', mistakes.unmarked],
]) {
  if (count) row(name, count, what, `${found} found`)
  if (found < count) problems.push(`${name}: only ${found} of ${count} mistakes were found, so this check proves nothing`)
}
console.log(`${Math.round((Date.now() - begin) / 1000)} seconds`)
assert.deepEqual(problems, [])

// ---- one page

/** The picture that our painter makes of a page. shown: see witness.ts */
async function picture(i, how, shown = 'everything') {
  return readPng(Buffer.from(await page.run(`proof.picture(${i}, ${JSON.stringify(how)}, '${shown}')`), 'base64'))
}

/** The ink of the same lines as normal text of a page. */
async function witness(i, { w, h, bleed }, scale) {
  await page.size((w + 2 * bleed) * scale, (h + 2 * bleed) * scale)
  await page.run(`proof.showWitness(${i}, ${scale})`)
  return inkOf(readPng(await page.photo()))
}
function areaOf({ x, w, base, up, down, size }, { bleed }, scale) {
  return [x - 0.1 * size, base - up * size, x + w + 0.1 * size, base + down * size].map(n => (n + bleed) * scale)
}

/** Is this line where the browser puts it? onePixel: how many points of the picture are one pixel for the eye. */
function judge(ink, truth, line, about, scale, onePixel) {
  const { alike, dx, dy } = compare(ink, truth, areaOf(line, about, scale)), moved = Math.max(Math.abs(dx), Math.abs(dy)) / onePixel
  return { alike, moved, fine: alike >= (line.size * scale < 10 ? TINY : ALIKE) && moved <= 1 }
}
function checkLines(output, ink, truth, about, scale, onePixel) {
  const seen = outputs.get(output) ?? { lines: 0, alike: 1, moved: 0 }
  outputs.set(output, seen)
  for (const line of about.lines) {
    const { alike, moved, fine } = judge(ink, truth, line, about, scale, onePixel)
    Object.assign(seen, { lines: seen.lines + 1, alike: Math.min(seen.alike, alike), moved: Math.max(seen.moved, moved) })
    if (!fine) problems.push(`${output}: "${line.text}" on ${about.name}: alike ${alike.toFixed(3)}, moved ${moved.toFixed(1)}`)
  }
}

/** Without the marks for left-to-right, the groups of a phone number in an Arabic line change their order. */
async function checkUnmarked(i, about, blank, truth, scale, onePixel) {
  const lines = about.lines.filter(({ marked }) => marked)
  if (!lines.length) return
  const wrong = inkOf(await picture(i, { scale }, 'unmarked'), blank)
  mistakes.unmarked.count += lines.length
  mistakes.unmarked.found += lines.filter(line => !judge(wrong, truth, line, about, scale, onePixel).fine).length
}

async function checkSignature(i, about) {
  const truth = await witness(i, about, 2), blank = await picture(i, { scale: 2 }, 'no text')
  checkLines('signature, screen', inkOf(await picture(i, { scale: 2 }), blank), truth, about, 2, 2)
  await page.size(about.w, about.h, 2)
  const photos = []
  for (const invisible of [false, true]) {
    await page.run(`proof.showSignature(${i}, ${invisible})`)
    photos.push(readPng(await page.photo()))
  }
  checkLines('signature, mail', inkOf(...photos), truth, about, 2, 2)
  await checkUnmarked(i, about, blank, truth, 2, 2)
}

async function checkPrint(i, about) {
  const { kind, unit, dpi } = about, small = SMALL[kind], real = dpi ? dpi / 25.4 : 1, how = dpi ? { dpi } : {}
  const truth = await witness(i, about, small), blank = await picture(i, { scale: small }, 'no text')
  checkLines(`${kind}, screen`, inkOf(await picture(i, { scale: small }), blank), truth, about, small, 1)
  await checkUnmarked(i, about, blank, truth, small, 1)
  const file = await picture(i, how), ink = inkOf(file, await picture(i, how, 'no text'))
  // On paper: 0.08 mm
  const onePixel = Math.max(1, unit === 'mm' ? real * 0.08 : 1)
  checkLines(`${kind}, PNG`, ink, await witness(i, about, real), about, real, onePixel)
  if (unit !== 'mm') return
  assert.equal(file.perMetre, Math.round(dpi / 0.0254))
  samePixels(Buffer.from(await page.run(`proof.pdf(${i})`), 'base64'), file, about)
}

async function checkLetters(i, about) {
  const truth = await witness(i, about, 1), ours = inkOf(await picture(i, {})), wrong = inkOf(await picture(i, {}, 'apart'))
  for (const line of about.lines) {
    const area = areaOf(line, about, 1), share = difference(ours, truth, area)
    letters.words++
    letters.most = Math.max(letters.most, share)
    if (share > LETTERS) problems.push(`letters: ${(100 * share).toFixed(2)} % of the ink of "${line.text}" differs`)
    if (!line.joined) continue
    mistakes.apart.count++
    if (difference(wrong, truth, area) > LETTERS) mistakes.apart.found++
  }
}

/** The PDF page is as big as it should be, and its picture is the PNG, pixel for pixel. */
function samePixels(pdf, png, { kind, w, h, bleed }) {
  const text = pdf.toString('latin1')
  const numbers = name => new RegExp(`/${name}\\[([^\\]]*)`).exec(text)[1].split(' ').map(n => (Number(n) / 72) * 25.4)
  const near = (actual, wanted) => actual.forEach((n, i) => assert.ok(Math.abs(n - wanted[i]) < 0.001, `${actual} instead of ${wanted}`))
  near(numbers('MediaBox'), [0, 0, w + 2 * bleed, h + 2 * bleed])
  near(numbers('TrimBox'), [bleed, bleed, w + bleed, h + bleed])
  const image = /\/Width (\d+)\/Height (\d+).*?\/Length (\d+)>>\nstream\n/s.exec(text), from = image.index + image[0].length
  assert.deepEqual([Number(image[1]), Number(image[2])], [png.w, png.h])
  const data = inflateSync(pdf.subarray(from, from + Number(image[3])))
  const pixels = image[0].includes('/Predictor') ? unfilter(data, png.w, png.h, 3) : data
  assert.equal(pixels.length, png.w * png.h * 3)
  // Safari writes a fourth value, for transparency
  for (let n = 0; n < png.w * png.h; n++) {
    for (let c = 0; c < 3; c++) {
      if (pixels[3 * n + c] !== png.pixels[png.bytes * n + c]) assert.fail(`The PDF differs from the PNG at point ${n}`)
    }
  }
  const seen = outputs.get(`${kind}, PDF`) ?? { pages: 0 }
  outputs.set(`${kind}, PDF`, seen)
  seen.pages++
}
