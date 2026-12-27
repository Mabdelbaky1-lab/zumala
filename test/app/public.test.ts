// The tools for what the public sees: the moving picture, the drivers of other browsers, and the table of what was tested.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execPath } from 'node:process'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { deflateSync } from 'node:zlib'
import { drive } from '../../tools/drivers.mjs'
import { gif } from '../../tools/gif.mjs'
import { tableOf, withTable, type Result } from '../../tools/report.mjs'

type Paint = (x: number, y: number) => number[]

/** A PNG without filters. Nobody reads its check sums here. */
function png(w: number, h: number, paint: Paint): Buffer {
  const rows = Array.from({ length: h }, (_, y) => [0, ...Array.from({ length: w }, (_, x) => paint(x, y)).flat()]).flat()
  const number = (n: number): number[] => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
  const chunk = (type: string, data: number[]): number[] =>
    [...number(data.length), ...[...type].map(letter => letter.charCodeAt(0)), ...data, 0, 0, 0, 0]
  const head = chunk('IHDR', [...number(w), ...number(h), 8, 2, 0, 0, 0])
  const picture = chunk('IDAT', [...deflateSync(Uint8Array.from(rows))])
  return Buffer.from(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...head, ...picture, ...chunk('IEND', [])]))
}

/** Reads a GIF as its standard says, and gives each picture as it is seen: the ones before it stay below. */
function readGif(file: Buffer) {
  const at16 = (at: number): number => file[at]! | (file[at + 1]! << 8)
  const w = at16(6), h = at16(8), colours = 2 << (file[10]! & 7), palette = file.subarray(13, 13 + colours * 3)
  const seen: string[] = Array(w * h).fill(''), frames: { ms: number; box: number[]; pixels: string[] }[] = []
  let at = 13 + colours * 3, ms = 0, clear = -1, loops = false
  const blocks = (): number[] => {
    const all: number[] = []
    for (; file[at]; at += file[at]! + 1) all.push(...file.subarray(at + 1, at + 1 + file[at]!))
    at++
    return all
  }
  for (;;) {
    const kind = file[at++]
    if (kind === 0x3b) return { w, h, frames, loops, rest: file.length - at }
    if (kind === 0x21) {
      const label = file[at++]
      if (label === 0xf9) { ms = at16(at + 2) * 10; clear = file[at + 1]! & 1 ? file[at + 4]! : -1 }
      if (label === 0xff) loops = String.fromCharCode(...file.subarray(at + 1, at + 12)) === 'NETSCAPE2.0'
      blocks()
      continue
    }
    assert.equal(kind, 0x2c)
    const [x, y, width, height] = [0, 2, 4, 6].map(step => at16(at + step)) as [number, number, number, number]
    at += 9
    const start = file[at++]!, data = blocks(), out: number[] = []
    let size = start + 1, bits = 0, held = 0, next = (1 << start) + 2, before: number[] | undefined
    let known = new Map<number, number[]>()
    const plain = (code: number): number[] | undefined => (code < 1 << start ? [code] : known.get(code))
    for (const byte of data) {
      held |= byte << bits
      bits += 8
      while (bits >= size) {
        const code = held & ((1 << size) - 1)
        held >>>= size
        bits -= size
        if (code === 1 << start) { size = start + 1; next = code + 2; known = new Map(); before = undefined; continue }
        if (code === (1 << start) + 1) break
        const now: number[] = plain(code) ?? [...before!, before![0]!]
        out.push(...now)
        if (before && next < 4096) known.set(next++, [...before, now[0]!])
        if (next === 1 << size && size < 12) size++
        before = now
      }
    }
    assert.equal(out.length, width * height)
    out.forEach((one, i) => {
      if (one !== clear) seen[(y + Math.floor(i / width)) * w + x + (i % width)] = String([...palette.subarray(one * 3, one * 3 + 3)])
    })
    frames.push({ ms, box: [x, y, width, height], pixels: [...seen] })
  }
}

test('gif.mjs keeps plain colours exactly, and writes only the part of a picture that has changed', () => {
  const stripes: Paint = x => [[28, 80, 168], [255, 255, 255], [38, 92, 76]][x % 3]!
  const dot: Paint = (x, y) => (x >= 20 && x < 24 && y >= 5 && y < 7 ? [255, 233, 74] : stripes(x, y))
  const { w, h, frames, loops, rest } = readGif(gif([
    { png: png(60, 40, stripes), ms: 500 }, { png: png(60, 40, dot), ms: 120 },
    { png: png(60, 40, dot), ms: 80 }, { png: png(60, 40, stripes), ms: 40 },
  ], 60))
  assert.deepEqual([w, h, loops, rest], [60, 40, true, 0])
  assert.deepEqual(frames.map(({ ms }) => ms), [500, 200, 40], 'a picture that is the same again only stays longer')
  assert.deepEqual(frames[1]!.box, [20, 5, 4, 2])
  const wanted = (paint: Paint): string[] => Array.from({ length: 60 * 40 }, (_, i) => String(paint(i % 60, Math.floor(i / 60))))
  assert.deepEqual(frames.map(({ pixels }) => pixels), [wanted(stripes), wanted(dot), wanted(stripes)])
})

test('gif.mjs finds 255 colours for a picture with thousands, makes it smaller, and survives a full table', () => {
  const many: Paint = (x, y) => [(x * 7) % 256, (y * 5) % 256, (x * y) % 256]
  const { w, h, frames } = readGif(gif([{ png: png(400, 200, many), ms: 100 }], 400)), [{ pixels }] = frames as [typeof frames[0]]
  assert.deepEqual([w, h], [400, 200])
  assert.ok(new Set(pixels).size <= 255)
  const far = pixels.map((colour, i) => {
    const wanted = many(i % 400, Math.floor(i / 400))
    return Math.hypot(...colour.split(',').map((value, k) => Number(value) - wanted[k]!))
  })
  assert.ok(far.reduce((sum, one) => sum + one, 0) / far.length < 30, 'the colours are near enough')
  const half = readGif(gif([{ png: png(40, 20, x => (x < 20 ? [0, 0, 0] : [200, 100, 50])), ms: 100 }], 20))
  assert.deepEqual([half.w, half.h, half.frames[0]!.pixels[0], half.frames[0]!.pixels[19]], [20, 10, '0,0,0', '200,100,50'])
})

/** Speaks like the driver of a browser and remembers what it was told. One session, one element. */
const DRIVER = `#!${execPath}
const http = require('node:http'), told = []
const port = Number(/--port=(\\d+)/.exec(process.argv.join())[1])
http.createServer(async (request, answer) => {
  let text = ''
  for await (const part of request) text += part
  const body = text ? JSON.parse(text) : undefined, path = request.url.replace('/session/one', ''), what = request.method + ' ' + path
  told.push([what, body])
  const isMissing = what === 'POST /element' && body.value === '.missing', times = told.filter(([one]) => one === what).length
  const isOld = what === 'POST /element/it/click' && (times === 2 || times > 3) // this control was drawn anew: once, and later again and again
  const failed = isMissing || isOld
  const value = isMissing ? { error: 'no such element', message: 'There is no .missing' } : isOld ? { error: 'stale element reference', message: 'gone' } : {
    'GET /status': { ready: told.length > 2 },
    'POST /session': { sessionId: 'one', capabilities: { browserName: 'fake', browserVersion: '1.2.3', platformName: 'test' } },
    'POST /element': { 'element-6066-11e4-a52e-4f735466cecf': 'it' },
    'POST /execute/sync': told,
    'GET /screenshot': Buffer.from('a picture').toString('base64'),
  }[what] ?? null
  answer.writeHead(failed ? 404 : 200, { 'content-type': 'application/json' }).end(JSON.stringify({ value }))
}).listen(port, '127.0.0.1')
`
test('drivers.mjs opens, presses, types and photographs through the protocol that all browsers know', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'zumala-driver-'))
  try {
    writeFileSync(pathToFileURL(join(folder, 'geckodriver')), DRIVER, { mode: 0o755 })
    const browser = await drive('firefox', { driver: join(folder, 'geckodriver') })
    assert.deepEqual([browser.name, browser.version], ['firefox', '1.2.3'])
    await browser.open('http://localhost/zumala/')
    await browser.size(390, 844)
    await browser.click('.button')
    await browser.type('#search', 'هدى')
    await browser.key('Enter')
    assert.equal((await browser.shot()).toString('latin1'), 'a picture')
    await browser.click('.drawn-anew')
    await assert.rejects(browser.click('.never-still'), /stale element reference/)
    await assert.rejects(browser.click('.missing'), /no such element: There is no \.missing/)
    const told = await browser.run('document.title') as [string, unknown][]
    const did = (what: string): unknown[] => told.filter(([one]) => one === what).map(([, body]) => body)
    assert.deepEqual(did('POST /url'), [{ url: 'http://localhost/zumala/' }])
    assert.deepEqual(did('POST /window/rect'), [{ width: 390, height: 844 }])
    assert.deepEqual(did('POST /element/it/value'), [{ text: 'هدى' }])
    assert.equal(did('POST /element/it/click').length, 1 + 2 + 6, 'at once, at the second time, and never')
    assert.match(JSON.stringify(did('POST /actions')), /"keyDown","value":"\uE007"/)
    assert.deepEqual(did('POST /execute/sync'), [{ script: 'return (document.title)', args: [] }])
    await browser.close()
    await assert.rejects(browser.run('1'), 'after close() the driver has ended')
    assert.equal(await drive('edge', { driver: join(folder, 'msedgedriver') }), undefined, 'a browser that is not there is not an error')
  } finally { rmSync(folder, { recursive: true, force: true }) }
})

test('report.mjs writes what was tested in both languages, and never calls something passed that was not tried', () => {
  const results: Result[] = [
    { what: 'chrome', version: '143.0', system: 'macOS 27', date: '2026-12-26', result: 'passed' },
    { what: 'firefox', version: '146.0', system: 'Linux', date: '2027-01-03', result: 'failed' },
    { what: 'safari', result: 'not tested here' },
  ]
  const english = tableOf(results, 'en'), arabic = tableOf(results, 'ar')
  assert.match(english, /^\| Browser \| Version \| System \| Date \| Result \|\n/)
  assert.match(english, /\| Chrome \| 143\.0 \| macOS 27 \| 26 December 2026 \| Passed \|/)
  assert.match(english, /\| Firefox \| 146\.0 \| Linux \| 3 January 2027 \| Failed \|/)
  assert.match(english, /\| Safari \| {2}\| {2}\| {2}\| Not tested here \|/)
  assert.match(english, /\| Edge \| {2}\| {2}\| {2}\| Not tested here \|/, 'one that nobody has mentioned stands there, too')
  assert.match(arabic, /\| Chrome \| 143\.0 \| macOS 27 \| 26 ديسمبر 2026 \| اجتاز \|/)
  assert.equal(arabic.split('\n').length, english.split('\n').length)

  const page = 'Before\n<!-- tested -->\nold\n<!-- /tested -->\nAfter\n'
  assert.equal(withTable(page, 'new'), 'Before\n<!-- tested -->\nnew\n<!-- /tested -->\nAfter\n')
  assert.throws(() => withTable('no marks', 'new'), /tested/)
  // On a computer that has tried one browser only, the lines of the others stay as they are
  const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8'), tried = tableOf([results[0]!], 'en', readme).split('\n')
  assert.deepEqual(tried.filter(line => !readme.includes(line)).length, 1)
  assert.deepEqual(tableOf([], 'en', readme).split('\n').slice(2), readme.match(/^\| (Chrome|Edge|Firefox|Safari) \|.*$/gm))
})

test('the workflow names every action by the fingerprint of its commit, and publishes only what has passed', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/pages.yml', import.meta.url), 'utf8')
  const actions = workflow.match(/uses:.*/g)!
  assert.ok(actions.length >= 9)
  assert.deepEqual(actions.filter(action => !/^uses: actions\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/.test(action)), [])
  assert.match(workflow, /\n  publish:\n    needs: \[check, browsers\]\n/)
  assert.match(workflow, /\nconcurrency:\n  group: .*github\.ref.*\n  cancel-in-progress: true\n/, 'an older run never goes public after a newer one')
  assert.match(workflow, /if: .*refs\/heads\/main.*repository\.private == false/)
  const { scripts } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { scripts: object }
  assert.deepEqual([...workflow.matchAll(/npm run (\w+)/g)].map(([, name]) => name!).filter(name => !(name in scripts)), [])
})
