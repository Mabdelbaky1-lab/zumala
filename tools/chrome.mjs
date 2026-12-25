// Drives one headless Chrome through its own debugging protocol, so the tests need no package.
// It talks through a pipe and opens no port. The profile lies in the temporary folder and is deleted at the end.
// Only the process that was started here is stopped.
import { execFileSync, spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PLACES = { darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', win32: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' }
export const CHROME = process.env.CHROME ?? PLACES[process.platform] ?? 'google-chrome'
// The processor paints the pages. The graphics card gets a few points of a letter wrong in about one of 40 pictures.
const QUIET = ['--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-background-networking', '--disable-component-update',
  '--mute-audio', '--use-mock-keychain', '--password-store=basic', '--hide-scrollbars',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1'] // there is no other site than this computer, so no test can lean on one
/** Chrome puts the next frame into a picture, and a page where nothing moves may have none for seconds. With this one it always has. */
const HEARTBEAT = '(function beat() { requestAnimationFrame(beat) })()'
const PATIENCE = 180
const KEYS = { Backspace: 8, Tab: 9, Enter: 13, Escape: 27, ' ': 32, PageUp: 33, PageDown: 34, End: 35, Home: 36, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Delete: 46, F2: 113 }
const wait = ms => new Promise(done => setTimeout(done, ms))

export async function chrome() {
  const profile = await mkdtemp(join(tmpdir(), 'zumala-chrome-'))
  const child = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, ...QUIET, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] })
  const kill = () => child.kill('SIGKILL'), stop = () => process.exit(1), [, , complaints, orders, answers] = child.stdio
  process.on('exit', kill)
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop) // else Chrome would go on without its test

  const open = new Map(), listeners = []
  let count = 0, parts = [], said = ''
  complaints.on('data', text => { said = (said + text).slice(-2000) })
  const send = (method, params = {}, sessionId) => new Promise((done, failed) => {
    const id = ++count, late = setTimeout(() => { open.delete(id); failed(new Error(`Chrome has not answered ${method} for ${PATIENCE} seconds: ${JSON.stringify(params).slice(0, 200)}`)) }, PATIENCE * 1000)
    open.set(id, { done, failed, late })
    orders.write(JSON.stringify({ id, method, params, sessionId }) + '\0')
  })
  const receive = text => {
    const { id, result, error, ...event } = JSON.parse(text)
    if (!id) return listeners.forEach(({ method, sessionId, act }) => method === event.method && sessionId === event.sessionId && act(event.params))
    const { done, failed, late } = open.get(id) ?? {}
    clearTimeout(late)
    open.delete(id)
    error ? failed?.(new Error(error.message)) : done?.(result)
  }
  answers.on('data', chunk => { // every message ends with a zero
    for (let end; (end = chunk.indexOf(0)) >= 0; chunk = chunk.subarray(end + 1)) { receive(Buffer.concat([...parts, chunk.subarray(0, end)])); parts = [] }
    parts.push(chunk)
  })
  const on = (method, act, sessionId) => listeners.push({ method, sessionId, act })
  const gone = why => { for (const { failed, late } of open.values()) { clearTimeout(late); failed(new Error(`Chrome has ended${why}. ${said.slice(-400)}`)) } open.clear() }
  orders.on('error', () => {}) // it has ended, and the next line says so
  child.on('error', () => gone(`, or it was never there: ${CHROME}`)).on('exit', () => gone(' before the test was done'))
  const { userAgent } = await send('Browser.getVersion')

  const names = new Map(), waiting = []
  on('Browser.downloadWillBegin', ({ guid, suggestedFilename }) => names.set(guid, suggestedFilename))
  on('Browser.downloadProgress', async ({ guid, state }) => { if (state === 'completed') waiting.shift()?.({ name: names.get(guid), data: await readFile(join(profile, guid)) }) })
  const keepFiles = browserContextId => send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: profile, eventsEnabled: true, ...(browserContextId && { browserContextId }) })
  await keepFiles()

  /** Every visitor has a memory of their own: what one of them has stored, the others do not find. */
  const visitors = new Map([[undefined, undefined]])
  async function known(visitor) {
    if (!visitors.has(visitor)) { const { browserContextId } = await send('Target.createBrowserContext'); await keepFiles(browserContextId); visitors.set(visitor, browserContextId) }
    return visitors.get(visitor)
  }

  return {
    /** The processes that hold the pages. */
    renderers: () => execFileSync('ps', ['-axo', 'pid=,ppid=,command=']).toString().split('\n').map(line => line.trim().split(/\s+/, 2).concat(line))
      .filter(([, parent, line]) => Number(parent) === child.pid && line.includes('--type=renderer')).map(([pid]) => pid),

    /**
     * Opens a page and waits until it is loaded. first: code that runs before anything on the page. lang and zone: the language and the time zone of the browser. visitor: somebody else at the same computer.
     * behind: nobody looks at it yet, as when a link is opened behind the page that this visitor is reading.
     * log: everything that went wrong or was written to the console. asked: every address that the page has asked for.
     */
    async page(address, { w = 1200, h = 900, scale = 1, mobile = false, first = '', lang, zone, visitor, behind = false } = {}) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId: await known(visitor), background: behind })
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
      const tell = (method, params) => send(method, params, sessionId), log = [], asked = []
      let loaded = () => {}
      on('Runtime.consoleAPICalled', ({ args }) => log.push(args.map(a => a.value ?? a.description).join(' ')), sessionId)
      on('Runtime.exceptionThrown', ({ exceptionDetails: e }) => log.push(e.exception?.description ?? e.text), sessionId)
      on('Log.entryAdded', ({ entry }) => log.push(entry.text), sessionId) // also what the security rule of the page has stopped
      on('Network.requestWillBeSent', ({ request }) => asked.push(request.url), sessionId)
      on('Page.loadEventFired', () => loaded(), sessionId)
      for (const part of ['Page', 'Runtime', 'Network', 'Log']) await tell(`${part}.enable`)
      const size = (width, height, deviceScaleFactor = 1) => tell('Emulation.setDeviceMetricsOverride', { width: Math.ceil(width), height: Math.ceil(height), deviceScaleFactor, mobile })
      await size(w, h, scale)
      if (mobile) await tell('Emulation.setTouchEmulationEnabled', { enabled: true })
      if (lang) { await tell('Emulation.setUserAgentOverride', { userAgent, acceptLanguage: lang }); await tell('Emulation.setLocaleOverride', { locale: lang }) }
      if (zone) await tell('Emulation.setTimezoneOverride', { timezoneId: zone })
      await tell('Page.addScriptToEvaluateOnNewDocument', { source: HEARTBEAT, worldName: 'driver' }) // a world of its own: the page cannot see it
      if (first) await tell('Page.addScriptToEvaluateOnNewDocument', { source: first })

      const load = async (method, params) => {
        const ready = new Promise(done => { loaded = done }), { errorText } = await tell(method, params)
        if (errorText) throw new Error(`${params.url} could not be opened: ${errorText}`)
        await ready
      }
      const run = async code => {
        const { result, exceptionDetails: e } = await tell('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true })
        if (e) throw new Error(`${e.exception?.description ?? e.exception?.value ?? e.text}\n    in the page, while running: ${code.slice(0, 300)}`)
        return result.value
      }
      /** The middle of an element that a hand can really reach, on a page that lies in front: Chrome moves no mouse over one behind. find: code that returns the element. */
      const middle = async find => (await tell('Page.bringToFront'), run(`(() => {
        const e = ${find}
        if (!e) throw new Error('There is nothing to click')
        e.scrollIntoView({ block: 'center', behavior: 'instant' })
        const box = e.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2, top = document.elementFromPoint(x, y)
        if (!e.contains(top)) throw new Error(top ? 'Something else lies there: ' + top.outerHTML.slice(0, 200) : 'It has no size, or it lies outside the window')
        return { x, y }
      })()`))
      const mouse = (type, at, more) => tell('Input.dispatchMouseEvent', { type, ...at, button: type === 'mouseMoved' ? 'none' : 'left', ...more })
      const modifiers = ({ alt, ctrl, meta, shift } = {}) => (alt && 1) | (ctrl && 2) | (meta && 4) | (shift && 8)
      const press = async (key, text, held) => {
        const windowsVirtualKeyCode = KEYS[key] ?? key.toUpperCase().charCodeAt(0), code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key === ' ' ? 'Space' : key
        for (const type of ['keyDown', 'keyUp']) await tell('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode, modifiers: modifiers(held), ...(text && type === 'keyDown' && { text }) })
      }
      const objectId = async find => (await tell('Runtime.evaluate', { expression: find })).result.objectId

      await load('Page.navigate', { url: address })
      if (behind && !(await run('document.hidden'))) throw new Error(`Nothing lies in front of ${address}: this visitor needs another page first`)
      return {
        log, asked, size, run, tell,
        goto: url => load('Page.navigate', { url }),
        reload: () => load('Page.reload', {}),
        close: () => send('Target.closeTarget', { targetId }),
        /** The whole window, a part { x, y, width, height }, or an element, given by code that returns it. */
        async photo(part) {
          const clip = typeof part === 'string' ? await run(`(() => { const { x, y, width, height } = (${part}).getBoundingClientRect(); return { x: x + scrollX, y: y + scrollY, width, height } })()`) : part
          return Buffer.from((await tell('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, ...(clip && { clip: { scale: 1, ...clip } }) })).data, 'base64')
        },
        /** A real click in the middle of an element, as if by hand. held: { ctrl, shift, alt, meta } */
        async click(find, held) {
          const at = await middle(find)
          for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await mouse(type, at, { clickCount: type === 'mouseMoved' ? 0 : 1, modifiers: modifiers(held) })
        },
        hover: async find => mouse('mouseMoved', await middle(find)),
        /** Takes an element and moves it by so many pixels. */
        async drag(find, dx, dy) {
          const { x, y } = await middle(find), steps = 8
          await mouse('mouseMoved', { x, y })
          await mouse('mousePressed', { x, y }, { clickCount: 1 })
          for (let i = 1; i <= steps; i++) await mouse('mouseMoved', { x: x + (dx * i) / steps, y: y + (dy * i) / steps }, { buttons: 1 })
          await mouse('mouseReleased', { x: x + dx, y: y + dy }, { clickCount: 1 })
        },
        async tap(find) {
          const at = await middle(find)
          await tell('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
          await tell('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        },
        /** One key, with others held down: key('z', { ctrl: true, shift: true }) */
        async key(key, held) {
          if (!(key in KEYS) && [...key].length > 1) throw new Error(`The driver does not know the key ${key}. It knows single letters and ${Object.keys(KEYS).join(', ')}.`)
          await press(key, key === 'Enter' ? '\r' : [...key].length === 1 && !held?.ctrl && !held?.meta ? key : undefined, held)
        },
        /** Writes letter by letter into what has the focus. */
        async type(text) { for (const letter of text) await (letter === '\n' ? press('Enter', '\r') : press(letter, letter)) },
        /** Puts files into <input type="file">. */
        choose: async (find, ...files) => tell('DOM.setFileInputFiles', { files, objectId: await objectId(find) }),
        async drop(find, ...files) {
          const at = await middle(find)
          for (const type of ['dragEnter', 'dragOver', 'drop']) await tell('Input.dispatchDragEvent', { type, ...at, data: { items: [], files, dragOperationsMask: 1 } })
        },
        /** The next file that the page saves. */
        file: (seconds = PATIENCE) => new Promise((done, failed) => {
          const late = setTimeout(() => { waiting.splice(waiting.indexOf(come), 1); failed(new Error(`No file was saved for ${seconds} seconds`)) }, seconds * 1000).unref()
          const come = file => { clearTimeout(late); done(file) }
          waiting.push(come)
        }),
        /** Waits until a line of code is true. */
        async until(code, seconds = 15) {
          for (const end = Date.now() + seconds * 1000; ; await wait(50)) {
            const trouble = await run(code).then(value => (value ? undefined : 'It is false'), error => error.message.split('\n')[0])
            if (!trouble) return
            if (Date.now() > end) throw new Error(`This never became true: ${code}\n    ${trouble}.${log.length ? ` The page has said: ${log.join(' | ').slice(0, 800)}` : ''}`)
          }
        },
      }
    },

    async close() {
      child.removeAllListeners('exit')
      const ended = child.exitCode === null && new Promise(done => child.on('exit', done))
      const late = () => new Promise(done => setTimeout(done, 3000).unref()) // unref: nobody stays for it when Chrome has ended before
      await Promise.race([send('Browser.close').catch(() => {}), late()])
      await Promise.race([ended, late().then(kill)])
      for (const pipe of child.stdio) pipe?.destroy() // a program that Chrome has woken, such as its updater, may still hold them, and Node would wait for it
      process.off('exit', kill)
      for (const signal of ['SIGINT', 'SIGTERM']) process.off(signal, stop)
      for (const { late } of open.values()) clearTimeout(late)
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    },
  }
}
