// The driver of the browser tests: it does what a hand would do, and a mistake in a test says clearly what is wrong. And the sheet of tools/side.mjs.
//   node test/browser/driver.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chrome } from '../../tools/chrome.mjs'
import { readPng } from '../../tools/pixels.mjs'

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><title>Driver</title><body>
<button id="plain">Plain</button> <button id="under">Under</button><p id="above" style="position:absolute;margin:0">I lie above it</p>
<input id="field"> <input id="file" type="file" multiple> <a id="link" href="/second">Second page</a><div style="height:2000px"></div><button id="far">Far down</button>
<script>
  var seen = [], note = what => seen.push(what), under = document.querySelector('#under').getBoundingClientRect()
  Object.assign(document.querySelector('#above').style, { left: under.x + 'px', top: under.y + 'px', width: under.width + 'px', height: under.height + 'px' })
  for (const type of ['click', 'touchstart']) addEventListener(type, e => note(type + ' ' + e.target.id))
  addEventListener('keydown', e => note(['key', e.key, e.ctrlKey && 'ctrl', e.shiftKey && 'shift', e.metaKey && 'meta', e.altKey && 'alt'].filter(Boolean).join(' ')))
  addEventListener('dragover', e => e.preventDefault())
  addEventListener('drop', async e => { e.preventDefault(); note('drop ' + [...e.dataTransfer.files].map(f => f.name).join()) })
  document.querySelector('#file').onchange = e => note('file ' + [...e.target.files].map(f => f.name + ' ' + f.size).join())
</script>`
const at = id => `document.querySelector('#${id}')`
const says = async (work, ...forms) => { const error = await work.then(() => assert.fail('this had to fail'), error => error); for (const form of forms) assert.match(error.message, form) }

const folder = await mkdtemp(join(tmpdir(), 'zumala-driver-')), files = ['list.csv', 'قائمة.txt'].map(name => join(folder, name))
for (const file of files) await writeFile(file, 'Huda')
const server = createServer((_, answer) => answer.setHeader('content-type', 'text/html').end(PAGE))
await new Promise(done => server.listen(Number(process.env.PORT ?? 0), '127.0.0.1', done))
const address = `http://127.0.0.1:${server.address().port}/`, browser = await chrome()
try {
  const page = await browser.page(address, { lang: 'ar', zone: 'Asia/Riyadh' }), seen = async () => { const all = await page.run('seen'); await page.run('seen.length = 0'); return all }

  // What a hand does
  await page.click(at('plain'))
  await page.click(at('far'))
  assert.deepEqual(await seen(), ['click plain', 'click far'], 'also what is far down')
  await page.click(at('field'))
  await page.type('Huda هدى')
  assert.equal(await page.run(`${at('field')}.value`), 'Huda هدى')
  assert.deepEqual((await seen()).slice(0, 4), ['click field', 'key H', 'key u', 'key d'], 'letter by letter')
  await page.key('ArrowLeft', { shift: true })
  await page.key('Backspace')
  await page.key('a', { ctrl: true })
  await page.key('z', { meta: true, shift: true })
  assert.deepEqual(await seen(), ['key ArrowLeft shift', 'key Backspace', 'key a ctrl', 'key z shift meta'])
  assert.equal(await page.run(`${at('field')}.value`), 'Huda هد', 'the keys also work')
  await page.choose(at('file'), files[0])
  await page.drop(at('plain'), ...files)
  assert.deepEqual(await seen(), ['file list.csv 4', 'drop list.csv,قائمة.txt'])
  assert.deepEqual(await page.run('[navigator.language, new Date(0).toLocaleDateString(undefined, { month: "long" }), new Date(0).getHours()]'), ['ar', 'يناير', 3], 'language and time zone are the ones that were asked for')

  // Going on, going back to the start, and somebody else at the same computer
  await page.run('sessionStorage.setItem("x", 1), localStorage.setItem("x", 1)')
  await page.goto(address + 'second')
  assert.equal(await page.run('location.pathname'), '/second')
  await page.reload()
  assert.deepEqual(await page.run('[sessionStorage.x, localStorage.x, seen.length]'), ['1', '1', 0])
  const stranger = await browser.page(address, { visitor: 'somebody else' }), friend = await browser.page(address)
  assert.deepEqual([await stranger.run('localStorage.x ?? null'), await friend.run('localStorage.x ?? null')], [null, '1'])
  const start = Date.now()
  await page.click(at('plain'))
  assert.deepEqual(await seen(), ['click plain'])
  assert.ok(Date.now() - start < 3000, 'a page behind another one comes to the front first, else Chrome waits five seconds for every movement of the mouse')
  const behind = await browser.page(address, { behind: true })
  assert.deepEqual([await behind.run('document.hidden'), await page.run('document.hidden')], [true, false], 'a page can be opened behind the one that somebody is reading')
  await friend.close()

  const phone = await browser.page(address, { w: 390, h: 800, mobile: true })
  await phone.tap(at('plain'))
  assert.deepEqual(await phone.run('seen'), ['touchstart plain', 'click plain'])
  assert.ok(await phone.run('navigator.maxTouchPoints > 0 && matchMedia("(pointer: coarse)").matches'))

  // Mistakes
  await says(page.click(at('nobody')), /nothing to click/i, /#nobody/)
  await says(page.click(at('under')), /I lie above it/, /#under/)
  await says(page.run('nobody.name'), /nobody is not defined/, /nobody\.name/)
  await page.run(`console.log('the page says this')`)
  await says(page.until('nobody.name === 1', 0.2), /nobody\.name === 1/, /nobody is not defined/, /the page says this/)
  await says(page.until('1 > 2', 0.2), /1 > 2/, /never became true/)
  await says(page.key('Retrun'), /Retrun/)
  await says(page.file(0.2), /no file/i)
  await says(browser.page(`http://127.0.0.1:1/`), /127\.0\.0\.1:1/, /could not be opened/)
  await says(browser.page('http://example.com/'), /example\.com/, /could not be opened: net::ERR_NAME_NOT_RESOLVED/) // whatever the network of this computer is like
  await says(browser.page(address, { behind: true, visitor: 'the first page of somebody' }), /nothing lies in front of/i)
  console.log('The driver does what a hand does, and it says what is wrong with a test.')

  // Two pictures on one sheet, also when one of them is twice as sharp
  const [design, shot] = ['design.png', 'shot.png'].map(name => join(folder, name)), box = { x: 0, y: 0, width: 200, height: 100 }
  await writeFile(design, await page.photo({ ...box, scale: 2 }))
  await writeFile(shot, await page.photo(box))
  const sheet = async (...more) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('../../tools/side.mjs', import.meta.url)), ...more], { encoding: 'utf8' })
    assert.equal(status, 0, stderr)
    return readPng(await readFile(stdout.trim()))
  }
  const both = await sheet(design, shot), part = await sheet(design, shot, '0,0,100,160')
  assert.ok(both.w === 400 && both.h > 400 && both.h < 520, `wide pictures stand one above the other: ${both.w} × ${both.h}`)
  assert.ok(part.w > 200 && part.w < 260 && part.h < 220, `tall parts stand beside each other: ${part.w} × ${part.h}`)
  console.log('A picture of the design and one of the page stand on one sheet.')
} finally {
  await browser.close()
  server.closeAllConnections()
  server.close()
  await rm(folder, { recursive: true, force: true })
}
