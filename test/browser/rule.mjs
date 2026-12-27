// The rule at the top of index.html, in a real browser: whatever code tries, nothing leaves the page and no foreign code comes in.
// The page asks nobody for anything anyway. This holds also when there is a mistake in it, or a name in a list that wants to be code.
//   node test/browser/rule.mjs
import assert from 'node:assert/strict'
import { createSocket } from 'node:dgram'
import { createServer } from 'node:http'
import { onStage } from './stage.mjs'

/** Another site: it lets everybody in, answers everything, and notes who has asked. */
async function otherSite() {
  const asked = []
  const server = createServer(({ url }, answer) => {
    asked.push(url.slice(1))
    answer.writeHead(200, { 'access-control-allow-origin': '*' }).end()
  })
  server.on('upgrade', ({ url }, socket) => { asked.push(url.slice(1)); socket.destroy() })
  await new Promise(done => server.listen(process.env.PORT ? Number(process.env.PORT) + 1 : 0, 'localhost', done))
  return {
    asked,
    address: `//localhost:${server.address().port}/`,
    close: () => new Promise(done => { server.close(done); server.closeAllConnections() }),
  }
}
const add = (tag, given) => `document.body.append(Object.assign(document.createElement('${tag}'), ${given}))`
const fileOf = (code, type = 'text/javascript') => `URL.createObjectURL(new Blob([${JSON.stringify(code)}], { type: '${type}' }))`
/** What code would try that somebody has smuggled in, and the part of the rule that has to stop it. there: the other site. */
const WAYS_OUT = {
  fetch: ['connect-src', `fetch(there + 'fetch', { mode: 'no-cors' })`],
  XMLHttpRequest: [
    'connect-src',
    `{ const request = new XMLHttpRequest(); request.open('GET', there + 'XMLHttpRequest'); request.send() }`,
  ],
  sendBeacon: ['connect-src', `navigator.sendBeacon(there + 'sendBeacon', 'x')`],
  EventSource: ['connect-src', `new EventSource(there + 'EventSource').onerror = event => event.target.close()`],
  WebSocket: ['connect-src', `new WebSocket('ws:' + there + 'WebSocket')`],
  picture: ['img-src', `new Image().src = there + 'picture'`],
  script: ['script-src-elem', add('script', `{ src: there + 'script' }`)],
  module: ['script-src-elem', `import(location.protocol + there + 'module')`],
  style: ['style-src-elem', add('link', `{ rel: 'stylesheet', href: there + 'style' }`)],
  font: ['font-src', `new FontFace('x', 'url(' + there + 'font)').load()`],
  sound: ['media-src', `new Audio(there + 'sound').load()`],
  frame: ['frame-src', add('iframe', `{ src: there + 'frame' }`)],
  object: ['object-src', add('object', `{ data: there + 'object' }`)],
  prefetch: ['default-src', add('link', `{ rel: 'prefetch', href: there + 'prefetch' }`)],
  ping: [
    'connect-src',
    `{ const link = Object.assign(document.createElement('a'), { href: '#ping', ping: location.protocol + there + 'ping' })
      document.body.append(link)
      link.click() }`,
  ],
  form: [
    'form-action',
    `{ ${add('iframe', `{ name: 'answer' }`)}
      const form = Object.assign(document.createElement('form'), { action: there + 'form', target: 'answer', method: 'post' })
      document.body.append(form)
      form.submit() }`,
  ],
}
const WAYS_IN = {
  'a script in the page': ['script-src-elem', add('script', `{ textContent: "broken('a script in the page')" }`)],
  'a word in a tag': [
    'script-src-attr',
    `document.createElement('div').innerHTML = '<img src="data:x" onerror="broken(\\'a word in a tag\\')">'`,
  ],
  'a link': [
    'script-src-elem',
    `{ const link = Object.assign(document.createElement('a'), { href: "javascript:broken('a link')" })
      document.body.append(link)
      link.click() }`,
  ],
  eval: ['script-src', `(0, eval)("broken('eval')")`],
  Function: ['script-src', `new Function("broken('Function')")()`],
  setTimeout: ['script-src', `setTimeout("broken('setTimeout')")`],
  'data:': ['script-src-elem', add('script', `{ src: "data:text/javascript,broken('data:')" }`)],
  'blob:': ['script-src-elem', add('script', `{ src: ${fileOf(`broken('blob:')`)} }`)],
  worker: ['worker-src', `new Worker(${fileOf('postMessage(1)')}).onmessage = () => broken('worker')`],
  // Every address of the page would lead there.
  base: ['base-uri', `{ ${add('base', '{ href: there }')}; if (document.baseURI.includes(there)) broken('base') }`],
}

/**
 * What no rule in a page can stop, so the texts of the page do not promise it: a picture from the server of the page itself, the way to
 * another page, and a call. The program does none of this. If one of them is stopped one day, the texts may promise more.
 */
async function knownLimits(open, server, site) {
  const page = await open(), socket = createSocket('udp4'), called = new Promise(done => socket.once('message', () => done(true)))
  await new Promise(done => socket.bind(0, '127.0.0.1', done))
  try {
    await page.run(`new Image().src = './picture.png?name', 1`)
    await page.run(`(async () => {
      call = new RTCPeerConnection({ iceServers: [{ urls: 'stun:127.0.0.1:${socket.address().port}' }] })
      call.createDataChannel('x')
      await call.setLocalDescription(await call.createOffer())
    })()`)
    assert.ok(await Promise.race([called, new Promise(done => setTimeout(done, 5000, false))]), 'a call')
    await page.run(`setTimeout(() => { location.href = location.protocol + '${site.address}way' }), 1`)
    for (let i = 0; i < 100 && !site.asked.includes('way'); i++) await new Promise(done => setTimeout(done, 50))
    assert.ok(site.asked.includes('way'), 'the way to another page')
    assert.ok(server.asked.some(path => path.endsWith('/picture.png')), 'a picture')
  } finally { socket.close() }
  for (const list of [page.log, page.asked]) list.length = 0
}

await onStage(async ({ open, server }) => {
  const site = await otherSite(), page = await open(), ways = Object.entries({ ...WAYS_OUT, ...WAYS_IN })
  const prepare = `window.there = '${site.address}', window.isBroken = [], window.broken = name => isBroken.push(name), 1`
  /** Tries one of them as the page itself would, not as the driver, for which Chrome makes exceptions. The answer: what has stopped it. */
  const attempt = (window, code, patience) => window.run(`new Promise(done => {
    document.addEventListener('securitypolicyviolation', event => done(event.effectiveDirective), { once: true })
    setTimeout(async () => { try { await (async () => { ${code} })() } catch { /* some of them complain, others are silent */ } })
    setTimeout(() => done('nothing'), ${patience})
  })`)

  try {
    await page.run(prepare)
    const stopped = {}
    for (const [name, [, code]] of ways) stopped[name] = await attempt(page, code, 3000)
    assert.deepEqual(stopped, Object.fromEntries(ways.map(([name, [rule]]) => [name, rule])), 'what stops each of them')
    assert.deepEqual([await page.run('isBroken'), site.asked], [[], []])
    assert.equal(await attempt(page, `fetch(location.href).catch(() => {})`, 3000), 'connect-src', 'not even the server of the page itself')
    assert.equal(
      page.log.filter(line => /Content Security Policy/.test(line)).length >= ways.length,
      true,
      'and whoever opens the console can read it',
    )
    page.log.length = 0

    // The same page, and Chrome does not keep to its rule. Now all of them must get through, else they would have proven nothing.
    const free = await open()
    await free.tell('Page.setBypassCSP', { enabled: true })
    await free.reload()
    await free.until('window.zumala')
    await free.run(prepare)
    for (const [, [, code]] of ways) assert.equal(await attempt(free, code, 100), 'nothing')
    assert.equal(await free.run(`fetch(location.href).then(({ ok }) => ok)`), true)
    await free.until(`isBroken.length === ${Object.keys(WAYS_IN).length}`)
    assert.deepEqual(
      [(await free.run('isBroken')).sort(), [...new Set(site.asked)].sort()],
      [Object.keys(WAYS_IN).sort(), Object.keys(WAYS_OUT).sort()],
    )
    for (const list of [free.log, free.asked, page.asked]) list.length = 0 // the tries themselves are not a mistake of the page
    await knownLimits(open, server, site)
  } finally { await site.close() }
  console.log(`The browser itself stops ${ways.length} ways to send something out or to bring code in. Three ways out are known that no rule stops.`)
})
