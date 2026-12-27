// What this browser remembers, and what it never does: the own list, the language, the files for the work without the internet.
// And how the page begins: in the language of its reader, and in browsers that are old or that refuse something.
//   node test/browser/store.mjs
import assert from 'node:assert/strict'
import { TEXTS } from '../../src/app/texts.ts'
import { PHONE_OF_2022 } from './old.ts'
import { onStage } from './stage.mjs'

const wait = ms => new Promise(done => setTimeout(done, ms))
const SAVED = 700 // ms, a little more than it takes until a change is kept
/** Everything that the browser has kept for this address. */
const memory = `(async () => ({
  lists: (await indexedDB.databases()).map(({ name }) => name),
  files: (await caches.keys()).length,
  workers: (await navigator.serviceWorker.getRegistrations()).length,
  words: Object.keys(localStorage),
}))()`
const nothing = { lists: [], files: 0, workers: 0, words: [] }
/** Does something with the entries of the memory, as only a test does. */
const inMemory = act => `new Promise((done, failed) => {
  const opening = indexedDB.open('zumala')
  opening.onupgradeneeded = () => opening.result.createObjectStore('kept')
  opening.onsuccess = () => {
    const transaction = opening.result.transaction('kept', 'readwrite'), entries = transaction.objectStore('kept'), asked = ${act}
    transaction.oncomplete = () => { opening.result.close(); done(asked.result) }
    transaction.onabort = failed
  }
})`
const keys = `${inMemory('entries.getAllKeys()')}.then(keys => keys.map(key => key.split('-')[0]))`
/** The list, who is chosen, and what the card of this person looks like. */
const shown = `(({ store, files }) => {
  const { people, sample } = store.doc, person = people.find(({ id }) => id === store.view.person)
  const card = files['src/app/dom.ts'].paint(store.pages(person)[1].page, store.pictures, 200, 'Card').toDataURL()
  return { names: people.map(({ nameEn }) => nameEn), sample, person: person.nameEn, pictures: store.pictures.size, card }
})(zumala)`
const names = page => page.run('zumala.store.doc.people.map(({ nameEn }) => nameEn)')
const isSample = page => page.run('zumala.store.doc.sample')

/** Two people and one photo, as somebody has them after a list came in. */
const bringList = page => page.play(async ({ store }) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 800 }), pen = canvas.getContext('2d')
  pen.fillStyle = '#c96'
  pen.fillRect(100, 100, 400, 500)
  const photo = await store.putPicture(await new Promise(done => canvas.toBlob(done)), 'photo')
  store.change({
    people: [{ id: 'p1', nameEn: 'Sara Al-Own', nameAr: 'سارة', photo }, { id: 'p2', nameEn: 'Omar Al-Own' }],
    office: { officeEn: 'Own Office', home: 'SA' },
    sample: false,
  })
  store.placePicture(photo, { middle: { x: 0.4, y: 0.3 }, zoom: 1.5 })
})
const comeBack = async page => { await page.reload(); await page.until('window.zumala') }

await onStage(async ({ open, server }) => {
  // ---- The first visit
  const page = await open({ visitor: 'Sara' })
  await page.until('navigator.serviceWorker.controller')
  assert.deepEqual(
    page.asked.map(address => address.slice(server.address.length)).filter(name => name.endsWith('.woff2')).sort(),
    ['alyamama-arabic', 'alyamama-latin', 'readex-arabic', 'readex-latin'].map(name => `fonts/${name}.woff2`),
  )
  await page.play(({ store }) => store.change({ people: store.doc.people.slice(1) }))
  await wait(SAVED)
  assert.deepEqual(
    await page.run(memory),
    { ...nothing, files: 1, workers: 1 },
    'nothing is kept of the sample office, also when somebody plays with it',
  )

  // ---- The own list is there again
  await page.run(`written = []
    const { put } = IDBObjectStore.prototype
    IDBObjectStore.prototype.put = function (...given) { written.push(given[1].split('-')[0]); return put.apply(this, given) }`)
  await bringList(page)
  await wait(SAVED)
  await page.play(({ store }) => store.change({ office: { ...store.doc.office, web: 'own.example' } }))
  await wait(SAVED)
  assert.deepEqual(
    await page.run('written'),
    ['project', 'picture:photo', 'project'],
    'a picture is written once, and not again with every change',
  )
  const before = await page.run(shown)
  await comeBack(page)
  assert.deepEqual(
    await page.run(shown),
    { ...before, names: ['Sara Al-Own', 'Omar Al-Own'], sample: false, person: 'Sara Al-Own', pictures: 1 },
    'with the photo, and with the place of the photo',
  )
  assert.equal(await page.run('zumala.store.undo()'), false)

  await page.play(({ store }) =>
    store.change({ people: store.doc.people.map(person => ({ ...person, titleEn: 'Manager', photo: undefined })) }))
  await comeBack(page)
  assert.deepEqual(
    await page.run('zumala.store.doc.people.map(({ titleEn }) => titleEn)'),
    ['Manager', 'Manager'],
    'also what was changed a moment before the page was closed',
  )
  assert.deepEqual(await page.run(keys), ['project'], 'a picture that nobody uses does not stay behind')
  await page.close()

  // ---- Two tabs. The one that comes to the front takes over what the other one has kept.
  const [first, second] = [await open({ visitor: 'Sara' }), await open({ visitor: 'Sara' })]
  await second.play(({ store }) => store.change({ people: store.doc.people.slice(1) }))
  await wait(SAVED)
  assert.deepEqual(await names(first), ['Sara Al-Own', 'Omar Al-Own'])
  await first.run(`times = 0, zumala.store.on('doc', () => times++), 1`)
  await first.tell('Page.bringToFront')
  await first.until('zumala.store.doc.people.length === 1')
  await wait(SAVED)
  assert.deepEqual(
    await first.run('[times, zumala.store.undo(), zumala.store.doc.people.length, zumala.store.undo()]'),
    [1, true, 2, false],
    'it does so once, and that is one step',
  )
  await second.tell('Page.bringToFront') // at once: a tab that goes to the back does not wait
  await second.until('zumala.store.doc.people.length === 2')

  // ---- A tab that is opened behind the one that somebody reads: Chrome does not draw it, and it is ready all the same
  const reading = await open({ visitor: 'Huda' })
  await bringList(reading)
  await wait(SAVED)
  await open({ visitor: 'somebody with the sample office' })
  for (const [visitor, pictures] of [['Huda', 1], ['somebody with the sample office', 30]]) {
    const behind = await open({ visitor, behind: true })
    assert.deepEqual(await behind.run('[document.hidden, zumala.store.pictures.size]'), [true, pictures], visitor)
    await behind.close()
  }

  // ---- With the sample office back, nothing is kept any more, until somebody takes the step back
  const again = page => page.play(async ({ store }) => {
    const { SAMPLE } = zumala.files['src/app/store.ts'], { samplePictures } = zumala.files['src/lib/index.ts']
    await store.open(SAMPLE, await samplePictures())
  })
  await again(reading)
  await wait(SAVED)
  assert.deepEqual((await reading.run(memory)).lists, [])
  await reading.run('zumala.store.undo()')
  await wait(SAVED)
  await comeBack(reading)
  assert.deepEqual(await reading.run('[zumala.store.doc.people.length, zumala.store.pictures.size]'), [2, 1])

  // ---- What lies there may be old or damaged, so it is checked like a file that somebody opens
  const entry = `{
    format: 1, people: [{ id: 'p7', nameEn: 'Sara', nobody: 'knows this' }], office: { officeEn: 'Own', web: 5 },
    settings: {}, changes: {}, pictures: [], at: 1,
  }`
  for (const [what, act, expected] of [
    ['an entry with parts that nobody knows', `entries.put(${entry}, 'project')`, [{ id: 'p7', nameEn: 'Sara' }]],
    ['an entry that makes no sense', `entries.put({ people: 'x', at: 'y' }, 'project')`, undefined],
    ['an empty memory', `entries.clear()`, undefined],
  ]) {
    const window = await open({ visitor: what })
    await window.run(inMemory(act))
    await comeBack(window)
    assert.deepEqual(await window.run('zumala.store.doc.sample ? undefined : zumala.store.doc.people'), expected, what)
    await window.run(`zumala.files['src/app/kept.ts'].forgetAll(zumala.store)`)
    assert.deepEqual((await window.run(memory)).lists, [], `${what} is removed too, although the page may never have shown it`)
    await window.close()
  }

  // ---- Two windows beside each other: both can be seen all the time, and whoever clicks into one sees the newer list
  for (const window of [first, second]) await window.tell('Emulation.setFocusEmulationEnabled', { enabled: true })
  assert.deepEqual([await first.run('document.hidden'), await second.run('document.hidden')], [false, false])
  await first.play(({ store }) => store.show({ tab: 'card', person: 'p1', together: true }))
  await second.play(({ store }) => store.change({ people: store.doc.people.toReversed() }))
  await wait(SAVED)
  await first.run(`dispatchEvent(new Event('focus'))`)
  await first.until(`zumala.store.doc.people[0].id === 'p2'`)
  const { tab, person, together } = await first.run('zumala.store.view')
  assert.deepEqual([tab, person, together], ['card', 'p1', true], 'it is the same list, so the screen stays as it was')

  // ---- Remove everything, from one of them
  // Another project of the same owner, at the same address.
  await first.run(`localStorage.setItem('other', 1)
    caches.open('other').then(() => new Promise(done => { indexedDB.open('other').onsuccess = () => done() }))`)
  await first.play(({ store }) => store.show({ lang: 'ar' }))
  assert.deepEqual((await first.run(memory)).words.sort(), ['other', 'zumala.lang'])
  await first.run(`zumala.files['src/app/kept.ts'].forgetAll(zumala.store)`)
  await second.until('zumala.store.doc.sample')
  await wait(SAVED)
  for (const tab of [first, second]) {
    assert.deepEqual(
      await tab.run(memory),
      { lists: ['other'], files: 1, workers: 0, words: ['other'] },
      'only what belongs to others is still there',
    )
    assert.deepEqual(
      await tab.run('[zumala.store.doc.people.length, zumala.store.pictures.size > 20, zumala.store.undo(), zumala.store.redo()]'),
      [30, true, false, false],
      'no step leads back',
    )
  }
  await comeBack(first)
  assert.equal(await isSample(first), true)

  // ---- A browser that refuses to keep anything
  // This also runs in the empty window before the page, and there is nothing to register there.
  const refuses = `{ const refuse = () => { throw new DOMException('refused', 'SecurityError') }
    for (const name of ['localStorage', 'caches', 'indexedDB']) Object.defineProperty(window, name, { get: refuse })
    const worker = window.ServiceWorkerContainer?.prototype ?? {}
    worker.register = worker.getRegistration = async () => refuse() }`
  const strict = await open({ first: refuses }), message = `document.querySelector('.toast')?.innerText ?? null`
  assert.equal(await isSample(strict), true)
  await strict.play(({ store }) => store.show({ lang: 'ar' }))
  assert.equal(await strict.run(message), null)
  await bringList(strict)
  await strict.until(`document.querySelector('.toast')`)
  assert.equal(await strict.run(message), TEXTS.ar.notes.noStore)
  await strict.run(`document.querySelector('.toast').remove()`)
  await strict.play(({ store }) => store.change({ people: store.doc.people.slice(1) }))
  await wait(SAVED)
  assert.equal(await strict.run(message), null, 'it is said once')
  await strict.run(`zumala.files['src/app/kept.ts'].forgetAll(zumala.store)`)
  assert.equal(await isSample(strict), true)
  console.log('The own list is there again, in every tab, until somebody removes it. Nothing is kept of the sample office.')
})

await onStage(async ({ open }) => {
  // ---- The language
  const facts = `(({ documentElement: { lang, dir }, title }) =>
    [lang, dir, title, location.search, localStorage.getItem('zumala.lang')])(document)`
  const [arabic, french, asked] = [
    await open({ lang: 'ar-SA', visitor: 'Omar' }),
    await open({ lang: 'fr' }),
    await open({ at: '?lang=ar' }),
  ]
  assert.deepEqual(await arabic.run(facts), ['ar', 'rtl', TEXTS.ar.title, '', null], 'the language of the browser')
  assert.deepEqual(await french.run(facts), ['en', 'ltr', TEXTS.en.title, '', null], 'English for everybody else')
  assert.deepEqual(await asked.run(facts), ['ar', 'rtl', TEXTS.ar.title, '?lang=ar', null], 'the language in the link comes first')
  await arabic.play(({ store }) => store.show({ lang: 'en', tab: 'card' }))
  assert.deepEqual(await arabic.run(facts), ['en', 'ltr', TEXTS.en.titleOf(TEXTS.en.tabs.card), '?lang=en', 'en'])
  assert.deepEqual(
    await (await open({ lang: 'ar-SA', visitor: 'Omar' })).run(facts),
    ['en', 'ltr', TEXTS.en.title, '', 'en'],
    'and is still there at the next visit',
  )

  // ---- Without its fonts the page still stands, in those of the system
  const bare = await open({
    first: 'FontFaceSet.prototype.load = async () => { throw new DOMException("The network is gone", "NetworkError") }',
  })
  assert.equal(
    await bare.run(`document.querySelector('#paper h2, #paper h1').getClientRects().length > 0 && document.getElementById('old').hidden`),
    true,
  )

  // ---- Undo, with a button and with keys
  const page = await open()
  const count = 'zumala.store.doc.people.length'
  const lessOne = () => page.play(({ store }) => store.change({ people: store.doc.people.slice(1) }, { ar: 'أقل بواحد', en: 'One less' }))
  await lessOne()
  assert.match(await page.run(`document.querySelector('.toast').innerText`), /^One less\s+Undo$/)
  await page.click(page.control(TEXTS.en.undo))
  assert.deepEqual(await page.run(`[${count}, document.querySelector('.toast')]`), [30, null])
  await lessOne()
  await page.play(({ store }) => store.change({ office: { ...store.doc.office, web: 'new.example' } }))
  assert.equal(
    await page.run(`document.querySelector('.toast')`),
    null,
    'a message whose button would now take back something else is gone',
  )
  await page.run('zumala.store.undo()')
  for (const [key, held, people] of [
    ['z', { ctrl: true, alt: true }, 29], ['z', { ctrl: true }, 30], ['z', { ctrl: true, shift: true }, 29], ['z', { meta: true }, 30],
    ['z', { meta: true, shift: true }, 29], ['z', {}, 29],
    ['z', { ctrl: true }, 30], ['y', { ctrl: true }, 29],
  ]) {
    await page.key(key, held)
    assert.equal(await page.run(count), people, `${JSON.stringify(held)} ${key}`)
  }
  // An Arabic keyboard has its W here, a French one there, and at last the Arabic Z.
  for (const [key, code, people] of [['ص', 'KeyW', 29], ['w', 'KeyZ', 29], ['ئ', 'KeyZ', 30]]) {
    await page.tell('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers: 2 })
    assert.equal(await page.run(count), people, `${key} on ${code}`)
  }
  await lessOne()
  await page.run(`document.getElementById('desk').append(Object.assign(document.createElement('input'), { id: 'field' }))
    document.getElementById('field').focus()`)
  await page.key('z', { ctrl: true })
  assert.equal(await page.run(count), 29, 'inside a field the keys belong to the field')

  // ---- The first thing that the Tab key finds leads to the results
  for (const [phone, size] of [[false, {}], [true, { w: 390, h: 844, mobile: true }]]) {
    const window = await open({ lang: 'ar', ...size })
    await window.key('Tab')
    assert.equal(await window.run(`document.activeElement.innerText`), TEXTS.ar.skip)
    await window.key('Enter')
    assert.deepEqual(
      await window.run(`[document.activeElement.id, zumala.store.view.place, location.hash]`),
      ['desk', 'results', ''],
      phone ? 'on a phone' : 'on a computer',
    )
  }

  // ---- Old browsers
  const everything = `(({ store }) =>
    JSON.stringify([${shown}, store.problems(), store.doc.people.map(person => store.pages(person))]))(zumala)`
  const old = await open({ first: PHONE_OF_2022 }), current = await open()
  assert.deepEqual(
    await old.run(`[typeof Map.groupBy, typeof Set.prototype.union, typeof Iterator]`),
    ['undefined', 'undefined', 'undefined'],
    'it is as old as it says',
  )
  for (const window of [old, current]) await window.until('zumala.store.problems().length')
  assert.ok(await old.run(everything) === await current.run(everything), 'everybody gets the same there, with the same questions')

  const sentences = `[...document.querySelectorAll('body *')]
    .filter(e => e.getClientRects().length && !e.children.length && e.innerText?.trim() && e.id !== 'skip')
    .map(e => [e.lang, getComputedStyle(e).direction, e.innerText])`
  const both = name => [['ar', 'rtl', TEXTS.ar[name]], ['en', 'ltr', TEXTS.en[name]]]
  const isSaid = `!document.getElementById('old').hidden`
  for (const [what, first, ready] of [
    ['without CompressionStream', 'delete window.CompressionStream', 'window.zumala'],
    ['without toReversed', 'delete Array.prototype.toReversed', isSaid],
    ['that fails in another way', 'HTMLCanvasElement.prototype.getContext = () => null', isSaid],
  ]) {
    const window = await open({ first, ready })
    assert.deepEqual(await window.run(sentences), both('tooOld'), `a browser ${what} gets this sentence, and nothing else to read`)
    if (what.startsWith('without')) {
      await window.tell('Network.setBlockedURLs', { urls: ['*/app.*.js'] })
      await window.reload()
      assert.deepEqual(
        await window.run(sentences),
        both('tooOld'),
        `a browser ${what} hears it at once, and not only when something fails later`,
      )
    }
    window.log.length = 0 // what has failed is allowed to say so
  }
  await current.run(`setTimeout(() => { throw new Error('later') }), 1`)
  await current.until('1')
  assert.equal(await current.run(`document.getElementById('old').hidden`), true, 'a mistake that comes later does not take the page away')
  assert.match(current.log.splice(0).join(), /later/)
  const plain = await open()
  await plain.tell('Emulation.setScriptExecutionDisabled', { value: true })
  await plain.reload()
  assert.deepEqual(await plain.run(sentences), both('noScript'), 'without JavaScript')
  console.log('The page speaks the language of its reader, takes every step back, and says so when a browser is too old for it.')
})

await onStage(async ({ open, goPublic, files, server }) => {
  const visit = (at = '') => open({ visitor: 'Sara', at })
  const title = async page => (await page.play(({ store }) => store.show({ tab: 'card' })), page.run('document.title'))
  const publish = number =>
    goPublic([
      ['src/app/texts.ts', '${part}, Zumala', `\${part}, version ${number}`],
      ['src/lib/everyone.css', 'color-scheme: light;', `color-scheme: light; --version: ${number};`],
    ])
  const kept = `caches.keys().then(names => Promise.all(names.map(async name =>
    (await (await caches.open(name)).keys()).map(({ url }) => url.split('/zumala/')[1]).sort())))`
  const all = files => [...files.keys()].filter(name => !['sw.js', 'social.png'].includes(name)).map(name => (name === 'index.html' ? '' : name)).sort()
  const staffName = files => [...files.keys()].find(name => name.startsWith('staff.'))
  const staffFile = files => `import('${server.address}${staffName(files)}').then(({ fonts }) => fonts.length)`
  const fonts = all(files).filter(name => name.endsWith('.woff2')).length

  /** Until the browser has fetched the version that is public now, and has put it in charge. */
  const inCharge = async (page, files) => {
    const version = /VERSION = '(\w+)'/.exec(files.get('sw.js'))[1]
    await page.until(`Promise.all([caches.keys(), navigator.serviceWorker.getRegistration()])
      .then(([names, { installing, waiting, active }]) =>
        names.at(-1) === 'zumala-${version}' && !installing && !waiting && active.state === 'activated')`)
  }

  // ---- A new version is there at the visit after the one that finds it, and nobody loses anything who has the page open
  const page = await visit()
  await inCharge(page, files)
  assert.deepEqual(await page.run(kept), [all(files)], 'the browser keeps every file that the page shows, and nothing else')
  const second = await publish(2), finder = await visit()
  assert.equal(await title(finder), 'Staff card, Zumala')
  await inCharge(finder, second)
  assert.equal(await title(await visit()), 'Staff card, version 2')
  assert.deepEqual(await page.run(kept), [all(files), all(second)])
  assert.ok(!second.has(staffName(files)))
  await page.tell('Network.clearBrowserCache') // the ordinary memory of the browser, which would have it for ten more minutes
  assert.equal(await page.run(staffFile(files)), fonts, 'the page that is still open gets its own file, which the server no longer has')
  const third = await publish(3)
  await inCharge(await visit(), third)
  assert.deepEqual(await page.run(kept), [all(second), all(third)], 'but not every version is kept for ever')

  // ---- Without the internet
  await page.tell('Page.bringToFront')
  await bringList(page)
  await wait(SAVED)
  await server.close()
  for (const at of ['', 'index.html', '?lang=ar']) {
    const window = await visit(at)
    assert.deepEqual(await names(window), ['Sara Al-Own', 'Omar Al-Own'], at)
    assert.equal(await window.run(`[...document.fonts].filter(({ status }) => status === 'loaded').length`), 4)
    assert.equal(await window.run(staffFile(third)), fonts)
    await window.reload()
    await window.until('window.zumala')
  }
  console.log('After one visit the page works without the internet, and a new version never takes the open one away.')
})
