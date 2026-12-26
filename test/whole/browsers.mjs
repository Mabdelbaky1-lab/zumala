// The whole path in Chrome, Edge, Firefox and Safari, each driven by the program that its maker gives away for this. A browser that is
// not on this computer, or that does not let itself be driven, is "not tested here", and never "passed".
//   node test/whole/browsers.mjs                 all four. This fails only when a browser that is here does not get through
//   node test/whole/browsers.mjs firefox safari  only these, and now all of them have to be here
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { release, tmpdir, version as nameOfWindows } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, write } from '../../tools/build.mjs'
import { chrome } from '../../tools/chrome.mjs'
import { drive } from '../../tools/drivers.mjs'
import { keep } from '../../tools/report.mjs'
import { serve } from '../../tools/serve.mjs'
import { walk } from './walk.mjs'

const quoted = JSON.stringify, wait = ms => new Promise(done => setTimeout(done, ms)), SHOTS = new URL('../../dist-shots/', import.meta.url)
/** The system by the name that people know it by: "macOS 27.3", "Ubuntu 26.04", "Windows Server 2025 Datacenter". */
async function systemHere() {
  try {
    if (process.platform === 'darwin') return `macOS ${execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8' }).trim()}`
    if (process.platform === 'win32') return nameOfWindows()
    return /^PRETTY_NAME="?([^"\n]+)/m.exec(await readFile('/etc/os-release', 'utf8'))[1]
  } catch { return `${process.platform} ${release()}` }
}
/** 159 of 159.0.4402.55, and 27.2 of 27.2 */
const shortOf = version => /^\d+(\.[1-9]\d*)?/.exec(version)?.[0] ?? version
/** Catches the files that a page saves, because each browser puts them somewhere else. */
const CATCH = `(() => {
  if (window.caught) return 1
  window.caught = []
  const made = new Map(), make = URL.createObjectURL, press = HTMLAnchorElement.prototype.click
  URL.createObjectURL = thing => { const address = make.call(URL, thing); made.set(address, thing); return address }
  HTMLAnchorElement.prototype.click = function () {
    if (this.download && made.has(this.href)) window.caught.push({ name: this.download, file: made.get(this.href) })
    else press.call(this)
  }
  return 1
})()`
const CAUGHT = `new Promise((done, failed) => {
  const { name, file } = window.caught.shift(), reader = new FileReader()
  reader.onload = () => done({ name, data: reader.result.slice(reader.result.indexOf(',') + 1) })
  reader.onerror = () => failed(reader.error)
  reader.readAsDataURL(file)
})`

/** Chrome without a driver of its own: the tests speak with it directly, and it does the same things. */
async function chromeItself() {
  const browser = await chrome(), page = await browser.page('about:blank', { w: 1440, h: 900 }), find = css => `document.querySelector(${quoted(css)})`
  const [, version] = /Chrome\/(\d+)/.exec(await page.run('navigator.userAgent'))
  return {
    name: 'chrome', version,
    open: page.goto, run: page.run, click: css => page.click(find(css)), key: page.key, size: page.size, shot: page.photo, close: browser.close,
  }
}

/** What a person does, in a browser that knows only the few orders of the protocol. servers: the page twice, as on two computers. */
function handOf(browser, servers, lang) {
  const { run } = browser
  const until = async (code, seconds = 60) => {
    for (const end = Date.now() + seconds * 1000; ; await wait(100)) {
      const isTrue = await run(`!!(${code})`).catch(() => false) // while a page is loading, nothing answers
      if (isTrue) return
      if (Date.now() > end) throw new Error(`This never became true: ${code}`)
    }
  }
  const hand = {
    run, until, click: browser.click, key: browser.key,
    async type(text) { for (const letter of text) await browser.key(letter) },
    give: (css, name, data) => run(`(field => {
      const files = new DataTransfer()
      files.items.add(new File([Uint8Array.from(atob('${Buffer.from(data).toString('base64')}'), letter => letter.charCodeAt(0))], ${quoted(name)},
        { type: ${quoted(name.endsWith('.svg') ? 'image/svg+xml' : '')} }))
      field.files = files.files
      return field.dispatchEvent(new Event('change', { bubbles: true }))
    })(document.querySelector(${quoted(css)}))`),
    async take(act) {
      await run(CATCH)
      await act()
      await until('window.caught.length', 120)
      const { name, data } = await run(CAUGHT)
      return { name, data: Buffer.from(data, 'base64') }
    },
    async see({ data }) {
      await writeFile(new URL('page.html', servers.staff.folder), data)
      await askedNobody(run)
      await browser.open(`${servers.staff.address}page.html`)
      return hand
    },
    async again() { await visit(servers.later); return hand },
    look: async name => { await writeFile(new URL(`${browser.name}-${name}-${lang}.png`, SHOTS), await browser.shot()) },
  }
  const visit = async ({ address }) => { await browser.open(`${address}?lang=${lang}`); await until(`document.querySelector('.f-row')`) }
  return { hand, visit }
}
/** Every address that this page has loaded something from. */
async function askedNobody(run) {
  const strangers = await run(`performance.getEntriesByType('resource').map(({ name }) => name).filter(name => !name.startsWith(location.origin) && !/^(data|blob):/.test(name))`)
  assert.deepEqual(strangers, [], 'the page has asked somebody else for something')
}

const asked = process.argv.slice(2), names = asked.length ? asked : ['chrome', 'edge', 'firefox', 'safari'], results = []
const folder = await mkdtemp(join(tmpdir(), 'zumala-browsers-')), inside = name => pathToFileURL(join(folder, `${name}/`)), port = Number(process.env.PORT ?? 0)
try {
  await mkdir(SHOTS, { recursive: true })
  await write(await build(), inside('site'))
  for (const name of names) {
    const date = new Date().toISOString().slice(0, 10), system = await systemHere()
    let browser, why = 'no driver on this computer'
    try { browser = await drive(name) } catch (error) { why = error.message.split('\n')[0] }
    if (!browser && name === 'chrome') browser = await chromeItself().catch(error => { why = error.message.split('\n')[0] })
    if (!browser) {
      results.push([name, 'not tested here', why])
      await keep({ what: name, result: 'not tested here' })
      continue
    }
    const servers = []
    let result = 'passed', said = `version ${browser.version}`
    try {
      const ends = {}
      for (const lang of ['en', 'ar']) {
        await browser.size(1440, 900)
        await mkdir(inside('staff'), { recursive: true })
        // Another port is another address, and there the browser remembers nothing
        for (const what of ['site', 'site', 'staff']) servers.push(await serve(inside(what), port && port + 1 + servers.length))
        const [first, later, staff] = servers.slice(-3)
        const { hand, visit } = handOf(browser, { later, staff: { ...staff, folder: inside('staff') } }, lang)
        await visit(first)
        ends[lang] = await walk(hand, lang)
        await askedNobody(hand.run)
        assert.deepEqual(servers.flatMap(({ asked }) => asked).filter(path => !path.startsWith('/zumala/') && path !== '/favicon.ico'), [])
      }
      assert.deepEqual(ends.ar, ends.en, 'both languages end with the same data')
    } catch (error) {
      result = 'failed'
      said = error.stack
      await browser.shot().then(picture => writeFile(new URL(`failed-${name}.png`, SHOTS), picture)).catch(() => {})
    } finally {
      await browser.close().catch(() => {})
      await Promise.all(servers.map(server => server.close()))
    }
    results.push([name, result, said])
    await keep({ what: name, version: shortOf(browser.version), system, date, result })
  }
} finally { await rm(folder, { recursive: true, force: true }) }

console.log(results.map(([name, result, said]) => `${name.padEnd(8)} ${result}, ${said}`).join('\n'))
if (results.some(([, result]) => result === 'failed' || (asked.length && result !== 'passed'))) process.exitCode = 1
