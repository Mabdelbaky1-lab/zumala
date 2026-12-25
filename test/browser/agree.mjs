// Proves in a real browser that the screen, the mail, the PNG and the PDF show every line of text at the same place and
// in the same order, in every look. The judge is the browser's own text engine: it sets each line a second time as normal page text.
//   node test/browser/agree.mjs                      in Chrome, all looks
//   node test/browser/agree.mjs webkit               in the engine of Safari, on a Mac
//   node test/browser/agree.mjs card greeting        only these kinds, also behind "webkit"
import assert from 'node:assert/strict'
import { inflateSync } from 'node:zlib'
import { chrome } from '../../tools/chrome.mjs'
import { compare, inkOf, readPng, unfilter } from '../../tools/pixels.mjs'
import { webkit } from '../../tools/webkit.mjs'

const ALIKE = 0.95 // 1 is the same pattern of ink. Lines in a wrong order stay below 0.8.
const TINY = 0.9   // letters of less than 10 points on the screen are only a few grey points each
const SMALL = { card: 10, certificate: 4, poster: 3, greeting: 0.5 } // points on the screen for one unit of the page
const wanted = process.argv.slice(2), only = wanted.filter(word => word !== 'webkit'), whole = !only.length || only.includes('signature')
const browser = wanted.includes('webkit') ? await webkit() : await chrome()
const results = new Map(), problems = [], sabotage = []
const note = (output, line, { alike, dx, dy }, onePixel) => {
  const seen = results.get(output) ?? { lines: 0, alike: 1, sideways: 0, down: 0 }
  results.set(output, { lines: seen.lines + 1, alike: Math.min(seen.alike, alike), sideways: Math.max(seen.sideways, Math.abs(dx) / onePixel), down: Math.max(seen.down, Math.abs(dy) / onePixel) })
  if (alike < (line.points < 10 ? TINY : ALIKE) || Math.abs(dx) > onePixel || Math.abs(dy) > onePixel) problems.push(`${output}: "${line.text}" in ${line.case} alike ${alike.toFixed(3)}, moved by ${dx}, ${dy}`)
}

try {
  const page = await browser.page(new URL('../../dist/proof.html', import.meta.url).href)
  const start = await page.run('proof.start()'), begin = page.asked.length
  assert.deepEqual(start, {
    people: 30, photos: 29, home: 'SA', count: 6, leftOut: [], unsure: [], same: true,
    problems: ['p7 photo.missing', 'p9 name.ar.missing', 'p12 phone.short', 'p18 number.twice', 'p19 number.twice', 'p25 photo.small', 'p29 name.long'],
  }, 'the sample list has exactly six mistakes')
  const story = Object.entries(await page.run('proof.story()'))
  for (const [title, remarks] of story) assert.deepEqual(remarks, /^card \w+ front/.test(title) ? ['p25 photo.small', ...(title.endsWith('both') ? ['p29 name.long'] : [])] : [], title) // one long name, and only where both languages stand on the card
  console.log(`The sample tells the same story in ${story.length} pages: one small photo and one long name, and nothing to say about everyday names.`)
  const picture = async (i, how, what = 'all') => readPng(Buffer.from(await page.run(`proof.picture(${i}, ${JSON.stringify(how)}, '${what}')`), 'base64'))
  const names = await page.run('proof.cases()')

  for (const i of names.keys()) {
    if (only.length && !only.includes(names[i].split(' ')[0])) continue
    const about = await page.run(`proof.describe(${i})`), { bleed, unit } = about, w = about.w + 2 * bleed, h = about.h + 2 * bleed
    for (const { outside, text } of about.lines) if (outside) problems.push(`${names[i]}: "${text}" leaves its box`) // the layout itself
    const area = (line, scale) => [line.x - 0.1 * line.size, line.base - line.up * line.size, line.x + line.w + 0.1 * line.size, line.base + line.down * line.size].map(n => (n + bleed) * scale)
    const witness = async scale => {
      await page.size(w * scale, h * scale)
      await page.run(`proof.showWitness(${i}, ${scale})`)
      return inkOf(readPng(await page.photo()))
    }
    const judge = (output, ink, truth, scale, onePixel) => about.lines.forEach(line => note(output, { ...line, points: line.size * scale, case: names[i] }, compare(ink, truth, area(line, scale)), onePixel))

    if (about.kind === 'signature') {
      const truth = await witness(2)
      judge('screen', inkOf(await picture(i, { scale: 2 }), await picture(i, { scale: 2 }, 'no text')), truth, 2, 2)
      await page.size(w, h, 2)
      const photos = []
      for (const invisible of [false, true]) { await page.run(`proof.showSignature(${i}, ${invisible})`); photos.push(readPng(await page.photo())) }
      judge('mail', inkOf(...photos), truth, 2, 2)
      if (names[i].includes('mixed')) { // sabotage: without the marks for left-to-right the check has to fail
        const wrong = inkOf(await picture(i, { scale: 2 }, 'scrambled'), await picture(i, { scale: 2 }, 'no text'))
        const mixed = about.lines.filter(line => /[\u0600-\u06FF].*\u202A|\u202A.*[\u0600-\u06FF]/.test(line.text)).map(line => compare(wrong, truth, area(line, 2)).alike)
        sabotage.push(...mixed.filter(alike => alike < 0.8))
      }
      continue
    }
    const how = about.dpi ? { dpi: about.dpi } : {}, real = about.dpi ? about.dpi / 25.4 : 1, small = SMALL[about.kind]
    judge('screen', inkOf(await picture(i, { scale: small }), await picture(i, { scale: small }, 'no text')), await witness(small), small, 1)
    const file = await picture(i, how)
    judge('PNG', inkOf(file, await picture(i, how, 'no text')), await witness(real), real, Math.max(1, unit === 'mm' ? real * 0.08 : 1)) // on paper: 0.08 mm
    if (unit !== 'mm') continue
    assert.equal(file.perMetre, Math.round(how.dpi / 0.0254))
    samePixels(Buffer.from(await page.run(`proof.pdf(${i})`), 'base64'), file, about)
  }
  assert.deepEqual(page.log, [], 'nothing was written to the console')
  assert.deepEqual(page.asked.slice(begin).filter(address => !/^(data|blob):/.test(address)), [], 'once the page and its fonts are there, nothing is asked for')
} finally { await browser.close() }

for (const [output, { lines, alike, sideways, down }] of results)
  console.log(output.padEnd(10), String(lines).padStart(4), alike === undefined ? 'pages' : `lines   alike ${alike.toFixed(3)} or more   moved by at most ${sideways.toFixed(1)} sideways and ${down.toFixed(1)} down (allowed: 1)`)
if (whole) console.log(`Without the marks for left-to-right the check fails, as it should: ${sabotage.length} lines, alike ${Math.max(...sabotage).toFixed(2)} at most`)
if (whole) assert.ok(sabotage.length >= 10)
assert.deepEqual(problems, [])

/** The PDF page is as big as it should be, and its picture is the PNG, pixel for pixel. */
function samePixels(pdf, png, { w, h, bleed }) {
  const text = pdf.toString('latin1'), numbers = name => new RegExp(`/${name}\\[([^\\]]*)`).exec(text)[1].split(' ').map(n => (Number(n) / 72) * 25.4)
  const near = (actual, wanted) => actual.forEach((n, i) => assert.ok(Math.abs(n - wanted[i]) < 0.001, `${actual} instead of ${wanted}`))
  near(numbers('MediaBox'), [0, 0, w + 2 * bleed, h + 2 * bleed])
  near(numbers('TrimBox'), [bleed, bleed, w + bleed, h + bleed])
  const image = /\/Width (\d+)\/Height (\d+).*?\/Length (\d+)>>\nstream\n/s.exec(text), from = image.index + image[0].length
  assert.deepEqual([Number(image[1]), Number(image[2])], [png.w, png.h])
  const data = inflateSync(pdf.subarray(from, from + Number(image[3]))), pixels = image[0].includes('/Predictor') ? unfilter(data, png.w, png.h, 3) : data
  assert.ok(Buffer.from(pixels).equals(Buffer.from(png.pixels.filter((_, i) => png.bytes === 3 || i % 4 < 3)))) // without the transparency that Safari writes
  results.set('PDF = PNG', { lines: (results.get('PDF = PNG')?.lines ?? 0) + 1 })
}
