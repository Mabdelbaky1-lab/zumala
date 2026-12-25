// Drives one headless Chrome through its own debugging protocol, so the tests need no package.
// The profile lies in dist/ and is deleted at the end. Only the process that was started here is stopped.
import { execFileSync, spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'

const PLACES = { darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', win32: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' }
export const CHROME = process.env.CHROME ?? PLACES[process.platform] ?? 'google-chrome'
const QUIET = ['--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-background-networking', '--disable-component-update',
  '--mute-audio', '--use-mock-keychain', '--password-store=basic', '--hide-scrollbars']
/** Chrome puts the next frame into a picture, and a page where nothing moves may have none for seconds. With this one it always has. */
const HEARTBEAT = '(function beat() { requestAnimationFrame(beat) })()'
const PATIENCE = 180_000
const wait = ms => new Promise(done => setTimeout(done, ms))

export async function chrome() {
  const dist = new URL('../dist/', import.meta.url).pathname
  await mkdir(dist, { recursive: true })
  const profile = await mkdtemp(join(dist, '.chrome-'))
  const child = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, ...QUIET, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const kill = () => child.kill('SIGKILL'), stop = () => process.exit(1)
  process.on('exit', kill)
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop) // else Chrome would go on without its test
  const address = await new Promise((done, failed) => {
    let said = ''
    child.on('error', failed)
    child.stderr.on('data', text => { said += text; const found = /DevTools listening on (ws:\S+)/.exec(said); if (found) done(found[1]) })
    setTimeout(() => failed(new Error('Chrome did not start: ' + said.slice(-400))), 30_000).unref()
  })

  const socket = new WebSocket(address), open = new Map(), listeners = []
  await new Promise((done, failed) => { socket.onopen = done; socket.onerror = failed })
  let count = 0
  const send = (method, params = {}, sessionId) => new Promise((done, failed) => {
    const id = ++count, late = setTimeout(() => { open.delete(id); failed(new Error(`Chrome has not answered ${method} for ${PATIENCE / 1000} seconds: ${JSON.stringify(params).slice(0, 200)}`)) }, PATIENCE)
    open.set(id, { done, failed, late })
    socket.send(JSON.stringify({ id, method, params, sessionId }))
  })
  socket.onmessage = ({ data }) => {
    const { id, result, error, ...event } = JSON.parse(data)
    if (!id) return listeners.forEach(({ method, sessionId, act }) => method === event.method && sessionId === event.sessionId && act(event.params))
    const { done, failed, late } = open.get(id) ?? {}
    clearTimeout(late)
    open.delete(id)
    error ? failed?.(new Error(error.message)) : done?.(result)
  }
  const on = (method, act, sessionId) => listeners.push({ method, sessionId, act })

  const names = new Map(), waiting = []
  on('Browser.downloadWillBegin', ({ guid, suggestedFilename }) => names.set(guid, suggestedFilename))
  on('Browser.downloadProgress', async ({ guid, state }) => { if (state === 'completed') waiting.shift()?.({ name: names.get(guid), data: await readFile(join(profile, guid)) }) })
  await send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: profile, eventsEnabled: true })

  return {
    /** The processes that hold the pages. */
    renderers: () => execFileSync('ps', ['-axo', 'pid=,ppid=,command=']).toString().split('\n').map(line => line.trim().split(/\s+/, 2).concat(line))
      .filter(([, parent, line]) => Number(parent) === child.pid && line.includes('--type=renderer')).map(([pid]) => pid),

    /** log: everything that went wrong or was written to the console. asked: every address the page has asked for. first: code that runs before anything on the page. */
    async page(address, { w = 1200, h = 900, scale = 1, mobile = false, first = '' } = {}) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
      const tell = (method, params) => send(method, params, sessionId), log = [], asked = []
      on('Runtime.consoleAPICalled', ({ args }) => log.push(args.map(a => a.value ?? a.description).join(' ')), sessionId)
      on('Runtime.exceptionThrown', ({ exceptionDetails: e }) => log.push(e.exception?.description ?? e.text), sessionId)
      on('Log.entryAdded', ({ entry }) => log.push(entry.text), sessionId) // also what the security rule of the page has stopped
      on('Network.requestWillBeSent', ({ request }) => asked.push(request.url), sessionId)
      for (const part of ['Page', 'Runtime', 'Network', 'Log']) await tell(`${part}.enable`)
      const size = (width, height, deviceScaleFactor = 1) => tell('Emulation.setDeviceMetricsOverride', { width: Math.ceil(width), height: Math.ceil(height), deviceScaleFactor, mobile })
      await size(w, h, scale)
      await tell('Page.addScriptToEvaluateOnNewDocument', { source: HEARTBEAT, worldName: 'driver' }) // a world of its own: the page cannot see it
      if (first) await tell('Page.addScriptToEvaluateOnNewDocument', { source: first })
      const loaded = new Promise(done => on('Page.loadEventFired', done, sessionId))
      await tell('Page.navigate', { url: address })
      await loaded
      const run = async code => {
        const { result, exceptionDetails: e } = await tell('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true })
        if (e) throw new Error(e.exception?.description ?? e.text)
        return result.value
      }
      return {
        log, asked, size, run, tell,
        photo: async clip => Buffer.from((await tell('Page.captureScreenshot', { format: 'png', ...(clip && { clip: { scale: 1, ...clip } }) })).data, 'base64'),
        /** A real click in the middle of an element, as if by hand. find: code that returns the element. */
        async click(find) {
          const { x, y } = await run(`(() => { const e = ${find}; e.scrollIntoView({ block: 'center' }); const { x, y, width, height } = e.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 } })()`)
          for (const type of ['mousePressed', 'mouseReleased']) await tell('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
        },
        async key(key) { for (const type of ['keyDown', 'keyUp']) await tell('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: { Escape: 27, Tab: 9, Enter: 13 }[key], ...(key === 'Enter' && type === 'keyDown' && { text: '\r' }) }) },
        /** The next file that the page saves. */
        file: () => new Promise(done => waiting.push(done)),
        /** Waits until a line of code is true. */
        async until(code) { for (let i = 0; i < 100; i++) { if (await run(code)) return; await wait(50) } throw new Error('This never became true: ' + code) },
      }
    },

    async close() {
      await Promise.race([send('Browser.close').catch(() => {}), wait(3000)])
      if (child.exitCode === null) await Promise.race([new Promise(done => child.on('exit', done)), wait(3000).then(kill)])
      child.stderr.destroy() // a program that Chrome has woken, such as its updater, may still hold this pipe, and Node would wait for it
      process.off('exit', kill)
      for (const signal of ['SIGINT', 'SIGTERM']) process.off(signal, stop)
      for (const { late } of open.values()) clearTimeout(late)
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    },
  }
}
