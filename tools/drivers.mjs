// Drives Chrome, Edge, Firefox and Safari through the drivers that their makers give away. They all speak one protocol, WebDriver.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'

/** folder: the variable that says on the machines of GitHub where the driver lies. */
const BROWSERS = {
  chrome: {
    driver: 'chromedriver', folder: 'CHROMEWEBDRIVER', name: 'chrome', options: { 'goog:chromeOptions': { args: ['--headless=new'] } },
  },
  edge: {
    driver: 'msedgedriver', folder: 'EDGEWEBDRIVER', name: 'MicrosoftEdge', options: { 'ms:edgeOptions': { args: ['--headless=new'] } },
  },
  firefox: {
    driver: 'geckodriver', folder: 'GECKOWEBDRIVER', name: 'firefox', options: { 'moz:firefoxOptions': { args: ['-headless'] } },
  },
  safari: { driver: 'safaridriver', name: 'safari', options: {} },
}
/** The keys that have no letter, as the protocol writes them. */
const KEYS = {
  Backspace: '\uE003', Tab: '\uE004', Enter: '\uE007', Escape: '\uE00C',
  PageUp: '\uE00E', PageDown: '\uE00F', End: '\uE010', Home: '\uE011',
  ArrowLeft: '\uE012', ArrowUp: '\uE013', ArrowRight: '\uE014', ArrowDown: '\uE015', Delete: '\uE017', F2: '\uE032',
}
const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf' // the name that the standard gives to an element in every answer
const PATIENCE = 20 // seconds until a driver has to be there

const wait = ms => new Promise(done => setTimeout(done, ms))
const freePort = () => new Promise((done, failed) => {
  const server = createServer().on('error', failed).listen(0, '127.0.0.1', () => {
    const { port } = server.address()
    server.close(() => done(port))
  })
})
/** Where a program lies: at the place that somebody names, in the folder of GitHub, or on the path. */
function placeOf({ driver, folder }) {
  const isWindows = process.platform === 'win32'
  const folders = [folder && process.env[folder], ...(process.env.PATH ?? '').split(isWindows ? ';' : ':')]
  return folders.filter(Boolean).map(one => join(one, isWindows ? `${driver}.exe` : driver)).find(existsSync)
}

/** Starts a browser. Gives nothing when its driver is not on this computer. driver: the program, when it lies somewhere else. */
export async function drive(browser, { driver = placeOf(BROWSERS[browser]) } = {}) {
  if (!driver || !existsSync(driver)) return
  const { name, options } = BROWSERS[browser], port = await freePort()
  const words = browser === 'safari' ? ['--port', String(port)] : [`--port=${port}`]
  const child = spawn(driver, words, { stdio: 'ignore' }), kill = () => child.kill()
  let problem
  child.on('error', error => { problem = error }).on('exit', () => { problem ??= new Error(`${driver} has ended`) })
  process.on('exit', kill)

  const tell = async (method, path, body) => {
    const answer = await fetch(`http://127.0.0.1:${port}${path}`, {
      method, ...(body && { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
    })
    const { value } = await answer.json()
    if (!answer.ok) throw new Error(`${value.error}: ${value.message}`)
    return value
  }
  const end = async () => {
    process.off('exit', kill)
    const ended = child.exitCode ?? new Promise(done => child.on('exit', done))
    kill()
    await ended
  }
  try {
    for (const late = Date.now() + PATIENCE * 1000; ; await wait(100)) {
      if (problem) throw problem
      if ((await tell('GET', '/status').catch(() => undefined))?.ready) break
      if (Date.now() > late) throw new Error(`${driver} has not answered for ${PATIENCE} seconds`)
    }
    const { sessionId, capabilities } = await tell('POST', '/session', { capabilities: { alwaysMatch: { browserName: name, ...options } } })
    const session = (method, path, body) => tell(method, `/session/${sessionId}${path}`, body)
    const element = async css => (await session('POST', '/element', { using: 'css selector', value: css }))[ELEMENT]
    /** Between finding and pressing, the page may draw a control anew. Whoever looks at the page presses the new one, and so does this. */
    const withElement = async (css, act) => {
      for (let more = 5; ; more--) {
        try { return await act(await element(css)) } catch (error) { if (!more || !error.message.startsWith('stale element')) throw error }
      }
    }
    return {
      name: browser, version: capabilities.browserVersion, system: capabilities.platformName,
      open: async address => { await session('POST', '/url', { url: address }) },
      /** One line of code. When it gives a promise, this waits for it. */
      run: code => session('POST', '/execute/sync', { script: `return (${code})`, args: [] }),
      click: async css => { await withElement(css, found => session('POST', `/element/${found}/click`, {})) },
      type: async (css, text) => { await withElement(css, found => session('POST', `/element/${found}/value`, { text })) },
      async key(name) {
        const value = KEYS[name] ?? name, actions = ['keyDown', 'keyUp'].map(type => ({ type, value }))
        await session('POST', '/actions', { actions: [{ type: 'key', id: 'keys', actions }] })
      },
      size: async (width, height) => { await session('POST', '/window/rect', { width, height }) },
      shot: async () => Buffer.from(await session('GET', '/screenshot'), 'base64'),
      async close() { try { await session('DELETE', '') } finally { await end() } },
    }
  } catch (error) {
    await end()
    throw error
  }
}
