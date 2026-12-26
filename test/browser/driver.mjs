// The tools of the browser tests: the driver does what a hand would do, a mistake in a test says clearly what is wrong, and the stage lets
// no mistake of a page pass.
//   node test/browser/driver.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chrome } from '../../tools/chrome.mjs'
import { readPng } from '../../tools/pixels.mjs'

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><title>Driver</title><body>
<button id="plain">Plain</button> <button id="under">Under</button><p id="above" style="position:absolute;margin:0">I lie above it</p>
<input id="field"> <input id="file" type="file" multiple> <a id="link" href="/second">Second page</a>
<div style="height:2000px"></div><button id="far">Far down</button>
<script>
  var seen = [], note = what => seen.push(what), under = document.querySelector('#under').getBoundingClientRect()
  for (const [name, value] of [['left', under.x], ['top', under.y], ['width', under.width], ['height', under.height]]) {
    document.querySelector('#above').style[name] = value + 'px'
  }
  for (const type of ['click', 'touchstart']) addEventListener(type, e => note(type + ' ' + e.target.id))
  addEventListener('keydown', e => note(['key', e.key, ...['ctrl', 'shift', 'meta', 'alt'].filter(name => e[name + 'Key'])].join(' ')))
  addEventListener('dragover', e => e.preventDefault())
  addEventListener('drop', async e => { e.preventDefault(); note('drop ' + [...e.dataTransfer.files].map(f => f.name).join()) })
  document.querySelector('#file').onchange = e => note('file ' + [...e.target.files].map(f => f.name + ' ' + f.size).join())
</script>`
/** In Arabic a page begins at its right end, and somebody has to push it to see the other one. */
const WIDE = `<!DOCTYPE html><html dir="rtl"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Wide</title>
<div style="width:900px;display:flex;justify-content:space-between"><button id="first">First</button><button id="last">Last</button></div>
<script>
  var seen = []
  addEventListener('click', e => seen.push(e.target.id))
</script>`
const at = id => `document.querySelector('#${id}')`
const says = async (work, ...forms) => {
  const error = await work.then(() => assert.fail('this had to fail'), error => error)
  for (const form of forms) assert.match(error.message, form)
}

const folder = await mkdtemp(join(tmpdir(), 'zumala-driver-')), files = ['list.csv', 'قائمة.txt'].map(name => join(folder, name))
process.on('exit', () => rmSync(folder, { recursive: true, force: true }))
for (const file of files) await writeFile(file, 'Huda')
const server = createServer(({ url }, answer) => answer.setHeader('content-type', 'text/html').end(url === '/wide' ? WIDE : PAGE))
await new Promise(done => server.listen(Number(process.env.PORT ?? 0), '127.0.0.1', done))
const address = `http://127.0.0.1:${server.address().port}/`, browser = await chrome()
try {
  const page = await browser.page(address, { lang: 'ar', zone: 'Asia/Riyadh' })
  const seen = async () => { const all = await page.run('seen'); await page.run('seen.length = 0'); return all }

  // What a hand does
  await page.click(at('plain'))
  await page.click(at('far'))
  assert.deepEqual(await seen(), ['click plain', 'click far'], 'also what is far down')
  await page.click(at('field'))
  const signs = '(&%#"!-$.\'0'
  await page.type(`Huda هدى${signs}`)
  assert.equal(await page.run(`${at('field')}.value`), `Huda هدى${signs}`, 'a full stop is no Delete, and a bracket no arrow')
  assert.deepEqual((await seen()).slice(0, 4), ['click field', 'key H', 'key u', 'key d'], 'letter by letter')
  await page.key('ArrowLeft', { shift: true })
  await page.key('Backspace')
  await page.key('a', { ctrl: true })
  await page.key('z', { meta: true, shift: true })
  assert.deepEqual(await seen(), ['key ArrowLeft shift', 'key Backspace', 'key a ctrl', 'key z shift meta'])
  assert.equal(await page.run(`${at('field')}.value`), `Huda هدى${signs.slice(0, -1)}`, 'the keys also work')
  await page.choose(at('file'), files[0])
  await page.drop(at('plain'), ...files)
  assert.deepEqual(await seen(), ['file list.csv 4', 'drop list.csv,قائمة.txt'])
  assert.deepEqual(
    await page.run('[navigator.language, new Date(0).toLocaleDateString(undefined, { month: "long" }), new Date(0).getHours()]'),
    ['ar', 'يناير', 3],
    'language and time zone are the ones that were asked for',
  )
  assert.equal(
    await page.run('!!document.createElement("canvas").getContext("webgl")'),
    false,
    'the processor paints, so the same page is the same picture every time',
  )

  // A browser that expects no new picture offers a pause of 50 ms, else only the time until the next one.
  const pause = '(async (longest = 0) => { for (let i = 0; i < 8; i++) {'
    + ' longest = Math.max(longest, await new Promise(done => requestIdleCallback(free => done(free.timeRemaining()))))'
    + ' } return longest })()'
  assert.ok(await page.run(pause) < 20, 'a page where nothing moves is still painted, else a photo of it can take seconds')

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
  assert.ok(
    Date.now() - start < 3000,
    'a page behind another one comes to the front first, else Chrome waits five seconds for every movement of the mouse',
  )
  const behind = await browser.page(address, { behind: true })
  assert.deepEqual(
    [await behind.run('document.hidden'), await page.run('document.hidden')],
    [true, false],
    'a page can be opened behind the one that somebody is reading',
  )
  await friend.close()

  const phone = await browser.page(address, { w: 390, h: 800, mobile: true })
  await phone.tap(at('plain'))
  assert.deepEqual(await phone.run('seen'), ['touchstart plain', 'click plain'])
  assert.ok(await phone.run('navigator.maxTouchPoints > 0 && matchMedia("(pointer: coarse)").matches'))
  await phone.goto(address + 'wide')
  for (const id of ['first', 'last']) await phone.tap(at(id))
  for (const id of ['first', 'last']) await phone.click(at(id))
  assert.deepEqual(await phone.run('seen'), ['first', 'last', 'first', 'last'], 'also on a page that is wider than the phone')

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
  // Whatever the network of this computer is like.
  await says(browser.page('http://example.com/'), /example\.com/, /could not be opened: net::ERR_NAME_NOT_RESOLVED/)
  await says(browser.page(address, { behind: true, visitor: 'the first page of somebody' }), /nothing lies in front of/i)
  console.log('The driver does what a hand does, and it says what is wrong with a test.')

  // Two pictures on one sheet, also when one of them is twice as sharp
  const [design, shot] = ['design.png', 'shot.png'].map(name => join(folder, name)), box = { x: 0, y: 0, width: 200, height: 100 }
  await writeFile(design, await page.photo({ ...box, scale: 2 }))
  await writeFile(shot, await page.photo(box))
  const sheet = async (...more) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [fileURLToPath(new URL('../../tools/side.mjs', import.meta.url)), ...more],
      { encoding: 'utf8' },
    )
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
}

// The stage. Each of these mistakes ends a test, which then leaves a picture of every window.
const broken = join(folder, 'broken.mjs'), pictures = [1, 2].map(n => new URL(`../../dist-shots/failed-broken-${n}.png`, import.meta.url))
await writeFile(broken, `import { onStage } from ${JSON.stringify(new URL('stage.mjs', import.meta.url).href)}
  const mistakes = {
    none: () => {},
    speaks: page => page.run('console.warn("the page says this")'),
    asks: async page => {
      await page.tell('Page.setBypassCSP', { enabled: true }) // else the page itself stops it, and says so
      await page.reload()
      await page.run('fetch("http://example.com/staff").catch(() => {})')
      page.log.length = 0
    },
    leaves: async page => { await page.run('console.warn("the page says this")'); await page.close() },
    nobody: page => page.click(page.control('Nobody')),
    twice: async page => {
      const paper = 'document.querySelector("#paper")'
      await page.run(paper + '.innerHTML = "<button>Two</button><a href=#>Two</a><button hidden>Two</button><button>One</button>"')
      await page.click(page.control('Two', paper))
    },
    wide: async (page, open) => {
      const phone = await open({ w: 390, h: 800, mobile: true })
      await phone.run('document.querySelector("#paper").innerHTML = "<p style=width:600px>Too wide</p>"')
      await phone.shot('too-wide')
    },
  }
  await onStage(async ({ open }) => {
    const page = await open()
    await open({ lang: 'ar', w: 390, h: 800 })
    await mistakes[process.argv[2]](page, open)
  })`)
const stage = mistake => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', broken, mistake], { encoding: 'utf8' })
for (const [mistake, ...forms] of [
  ['speaks', /the page has said something/, /the page says this/],
  ['asks', /asked somebody else/, /http:\/\/example\.com\/staff/],
  ['leaves', /the page has said something/, /the page says this/],
  ['nobody', /No controls are called “Nobody”/],
  ['twice', /2 controls are called “Two”. There are: Two \| Two \| One/],
  ['wide', /too-wide: the page is 6\d\d px wide, its window 390 px/],
]) {
  const { status, stderr } = stage(mistake)
  assert.equal(status, 1, `${mistake} went unnoticed`)
  for (const form of forms) assert.match(stderr, form)
  assert.match(stderr, /Window 1 when the test failed: .*failed-broken-1\.png/)
  assert.ok(existsSync(pictures[0]))
}
assert.ok(existsSync(pictures[1]), 'every window has its picture')
const { status, stderr } = stage('none')
assert.deepEqual([status, stderr], [0, ''])
assert.deepEqual(pictures.map(picture => existsSync(picture)), [false, false], 'nobody looks at the pictures of a mistake that is repaired')
console.log('The stage lets no mistake pass, and leaves a picture of every window.')
