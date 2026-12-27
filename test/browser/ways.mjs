// The ways that people take and that testers forget: the wrong button at the wrong moment, the way back of a phone, the Tab key right
// after a word, two windows, files that come in a heap. Nothing gets lost there, and nobody ends in an empty place.
//   node test/browser/ways.mjs                  everything
//   node test/browser/ways.mjs phone typing     only these chapters, by the names below
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TEXTS } from '../../src/app/texts.ts'
import { onStage } from './stage.mjs'

const wait = ms => new Promise(done => setTimeout(done, ms))
const at = key => `document.querySelector('[data-key="${key}"]')`
const FOCUS = `(e => e.dataset.key ?? e.tagName)(document.activeElement)`
const text = (page, find) => page.run(`document.querySelector(${JSON.stringify(find)})?.innerText.replace(/\\s+/g, ' ').trim()`)
const view = (page, ...keys) => page.play(({ store }, keys) => keys.map(key => store.view[key]), keys)
const paste = (page, words) => page.run(`(data => {
  data.setData('text/plain', ${JSON.stringify(words)})
  document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
})(new DataTransfer())`)
/** Does this browser ask before the page goes? */
const asks = page => page.run(`(event => { dispatchEvent(event); return event.defaultPrevented })(new Event('beforeunload', { cancelable: true }))`)
/** Is all of it inside of the window, and nothing over it? */
const isInSight = (page, find) => page.run(`(e => {
  const { top, bottom, x, width } = e.getBoundingClientRect()
  return top >= 0 && bottom <= innerHeight && e.contains(document.elementFromPoint(x + width / 2, (top + bottom) / 2))
})(${find})`)
const people = (...lines) => ['Name\tMobile\tE-mail', ...lines].join('\n')
const LIST = people('Sara Al-Own\t0522000901\tsara@own.example', 'Omar Al-Own\t0522000902\tomar@own.example', 'Lina Al-Own\t0522000903\tlina@own.example')
const take = async (page, list = LIST) => {
  await page.click(at('paste'))
  await paste(page, list)
  await page.until(at('column-use'))
  await page.click(at('column-use'))
}
const PHONE = { w: 390, h: 700, mobile: true }, folder = await mkdtemp(join(tmpdir(), 'zumala-ways-'))

const chapters = {
  // ---- Below 1280 pixels a list comes in, and the three places would throw it away
  async bringing({ open }) {
    for (const lang of ['ar', 'en']) for (const how of [PHONE, { w: 1200, h: 750 }]) {
      const page = await open({ lang, ...how })
      await page.click(at('paste'))
      await paste(page, LIST)
      await page.until(at('column-use'))
      assert.ok(await isInSight(page, at('column-use')), 'the button that takes the list in is in sight at once')
      assert.equal(await page.run(`document.querySelector('.f-places').getClientRects().length`), 0)
      await page.click(at('kind-0'))
      assert.ok(await page.run(`document.querySelector('.f-kinds').getBoundingClientRect().bottom <= innerHeight`))
      await page.key('Escape')
      await page.play(({ desk }) => desk.handOut()) // whoever finds another way to it finds something there
      assert.deepEqual(await view(page, 'paper', 'place'), ['list', 'download'])
      assert.ok(await page.run(`!!document.querySelector('.d-sheet h2')`))
      // Nothing is lost: the message brings the list back
      assert.equal(await text(page, '.toast'), `${TEXTS[lang].notes.notTaken} ${TEXTS[lang].encoding.go}`)
      await page.click(`document.querySelector('.toast .link')`)
      await page.click(at('column-use'))
      assert.equal(await page.play(({ store }) => store.doc.people.length), 3)
      assert.equal(await page.run(`!!document.querySelector('.toast')?.innerText.includes(${JSON.stringify(TEXTS[lang].notes.notTaken)})`), false)
      await page.close()
    }
  },

  // ---- The way back of a phone
  async phone({ open }) {
    const page = await open(PHONE), back = async () => { await page.run('history.back()'); await wait(120) }, place = name => at(`place-${name}`)
    const start = await page.run('history.length')
    await page.click(place('results'))
    await back()
    assert.deepEqual(await view(page, 'place'), ['list'], 'from the results to the list')
    await page.click(place('download'))
    await page.click(place('results'))
    await back()
    assert.deepEqual(await view(page, 'place', 'sheet'), ['list', null], 'however many places somebody has seen')
    for (const name of ['results', 'list', 'results', 'list']) { await page.click(place(name)); await wait(120) }
    assert.ok(await page.run('history.length') <= start + 1, 'one step stands for all of it')
    assert.deepEqual(await page.run('history.state'), null)

    // A small window closes first, and what is behind it stays
    await page.click(place('results'))
    await page.play(({ store }) => store.show({ sheet: 'about' }))
    await back()
    assert.deepEqual(await view(page, 'place', 'sheet'), ['results', null])
    await back()
    assert.deepEqual(await view(page, 'place'), ['list'])

    // A list that comes in is not thrown away in silence, and the language stays the chosen one
    await page.click(place('results'))
    await page.play(({ store }) => store.show({ lang: 'ar' }))
    await back()
    assert.equal(await page.run('location.search'), '?lang=ar')
    await page.click(at('paste'))
    await paste(page, LIST)
    await page.until(at('column-use'))
    await back()
    assert.deepEqual(await view(page, 'paper', 'place'), ['list', 'list'])
    await page.click(`document.querySelector('.toast .link')`)
    await page.click(at('column-use'))
    assert.equal(await page.play(({ store }) => store.doc.people.length), 3)
    await page.close()

    // A link to a band opens its window, and the way back from it leads to the page
    const sent = await open({ ...PHONE, at: '#letters=Huda' })
    assert.deepEqual(await view(sent, 'sheet'), ['letters'])
    await sent.run(`location.hash = 'letters=Reem', 1`)
    await wait(120)
    assert.deepEqual([...await view(sent, 'sheet'), await sent.run(`${at('letters-name')}.value`)], ['letters', 'Reem'])
    await sent.click(at('letters-close'))
    await wait(200)
    assert.deepEqual([...await view(sent, 'sheet', 'place'), await sent.run('location.hash')], [null, 'list', ''], 'closed is closed')
    await sent.close()

    // On a wide screen everything lies side by side, and the history has nothing of it
    const wide = await open(), before = await wide.run('history.length')
    await wide.click(at('tab-card'))
    await wide.click(at('download'))
    assert.equal(await wide.run('history.length'), before)
    await wide.close()

    // Another slip begins at its top
    for (const lang of ['ar', 'en']) {
      const small = await open({ lang, ...PHONE })
      await small.play(({ store }) => store.show({ tab: 'greeting' }))
      for (const next of ['look', 'tab-signature', 'tab-card']) {
        await small.run('scrollTo(0, document.documentElement.scrollHeight)')
        assert.ok(await small.run('scrollY > 200'))
        await small.run(`${at(next)}.click()`)
        assert.equal(await small.run('scrollY'), 0, next)
      }
      await small.close()
    }
  },

  // ---- Reload in the middle
  async reload({ open }) {
    const page = await open()
    assert.equal(await asks(page), false, 'usually nobody is asked')
    await page.click(at('paste'))
    assert.equal(await asks(page), false)
    await paste(page, LIST)
    await page.until(at('column-use'))
    assert.equal(await asks(page), true, 'a list that is not taken in yet')
    await page.click(at('column-use'))
    assert.equal(await asks(page), false)
    await page.play(({ desk }) => desk.handOut())
    await page.until(at('go'))
    const file = page.file()
    await page.run(`${at('go')}.click()`)
    assert.equal(await asks(page), true, 'files that are being made')
    await file
    await page.until(`(event => { dispatchEvent(event); return !event.defaultPrevented })(new Event('beforeunload', { cancelable: true }))`)
    await page.close()
  },

  // ---- Files that come in a heap
  async files({ open }) {
    const photo = fileURLToPath(new URL('../files/rowena.jpg', import.meta.url)), { readFile } = await import('node:fs/promises')
    const picture = await readFile(photo), names = ['Sara', 'Omar', 'Lina']
    for (const [i] of names.entries()) {
      await mkdir(join(folder, 'staff', `090${i + 1}`), { recursive: true })
      await writeFile(join(folder, 'staff', `090${i + 1}`, 'photo.jpg'), picture)
    }
    await writeFile(join(folder, 'staff', 'Thumbs.db'), 'x')
    await writeFile(join(folder, 'list.csv'), ['Name,Staff number,Mobile', ...names.map((name, i) => `${name} Al-Own,090${i + 1},052200090${i + 1}`)].join('\n'))
    await writeFile(join(folder, 'logo.jpg'), picture)
    const page = await open()
    await page.drop(`document.querySelector('#paper')`, join(folder, 'logo.jpg'), join(folder, 'list.csv'))
    await page.until(at('column-use'))
    assert.match(await text(page, '.toast'), /^Not used: .?logo\.jpg/)
    await page.click(at('column-use'))
    await page.drop(`document.querySelector('#paper')`, ...names.map((_, i) => join(folder, 'staff', `090${i + 1}`)))
    await page.until(`document.querySelector('#f-photo-count')?.innerText === ${JSON.stringify(TEXTS.en.photos.matched(3, 3))}`)
    assert.ok(await page.play(({ store }) => new Set(store.doc.people.map(({ photo }) => photo)).size === 3))
    await page.click(at('photos-done'))
    await page.drop(`document.querySelector('#paper')`, join(folder, 'staff'))
    await page.until(`document.querySelector('#f-photo-count')?.innerText === ${JSON.stringify(TEXTS.en.photos.matched(3, 3))}`)
    await page.until(`/^Not used: .?staff.Thumbs\\.db/.test(document.querySelector('.toast')?.innerText)`, 3)
    await page.close()
  },

  // ---- One download at a time, for the office that it was made for, and a part that is let go
  async hands({ open }) {
    const page = await open()
    await take(page)
    await page.play(({ desk }) => desk.handOut())
    await page.until(at('go'))
    await page.run(`saved = 0, HTMLAnchorElement.prototype.click = function () { if (this.download) saved++ }, 1`)
    await page.run(`(go => { go.click(); go.click() })(${at('go')})`)
    await page.until('saved > 0')
    await wait(1500)
    assert.equal(await page.run('saved'), 1, 'pressed twice, and there is one file')
    assert.ok(await page.play(({ store }) => store.doc.given?.card?.people.length === 3))

    // The list of another office comes in while the files are made: what goes out then has nothing to do with it
    await page.click(at('again'))
    await page.play(({ store }) => store.show({ sheet: 'handout' }))
    await page.click(`document.querySelector('[name=d-which][value=all]')`)
    await page.run(`${at('go')}.click(), zumala.store.change({ people: [{ id: 'p77', nameEn: 'Huda Hill' }], given: undefined }), 1`)
    await page.until('saved > 1')
    await wait(300)
    assert.equal(await page.play(({ store }) => store.doc.given), undefined)

    // A part follows the mouse only as long as it is held
    await page.play(({ store }) => { store.show({ tab: 'greeting' }); store.show({ part: { page: 'square', id: 'greetingEn' } }) })
    await wait(200)
    const now = () => page.play(({ store }) => JSON.stringify(store.doc.settings.changes)), held = `document.querySelector('.d-chosen')`
    const [x, y] = await page.run(`(({ x, y, width, height }) => [x + width / 2, y + height / 2])(${held}.getBoundingClientRect())`)
    const mouse = (type, x, y, buttons) => page.tell('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 })
    await mouse('mousePressed', x, y, 1)
    for (const by of [5, 10]) await mouse('mouseMoved', x, y + by, 1)
    await mouse('mouseReleased', x, y + 10, 0)
    const put = await now()
    assert.notEqual(put, '{}')
    for (const by of [20, 40]) await mouse('mouseMoved', x, y + by, 0)
    assert.equal(await now(), put, 'and then it stays')
    await page.close()
  },

  // ---- Two mistakes of one person
  async mistakes({ open }) {
    const list = people('Sara Al-Own\t05220009\tsara@own', 'Omar Al-Own\t0522000902\tomar@own.example', 'Lina Al-Own\t05220009031\tlina@own.example',
      'Hadi Al-Own\t0522000904\thadi@own.example')
    for (const lang of ['ar', 'en']) {
      const page = await open({ lang })
      await take(page, list)
      await page.play(({ store }) => store.show({ slip: undefined }))
      await page.until(`document.querySelector('.f-fix')?.innerText.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(TEXTS[lang].toFix(3))}`)
      const now = () => page.run(`[document.querySelector('.f-chosen')?.dataset.key, document.querySelector('.f-box input')?.value]`)
      await page.click(at('to-fix'))
      const seen = [await now()]
      for (let i = 0; i < 3; i++) { await page.key('Enter'); await wait(60); seen.push(await now()) }
      const [first, second, third, fourth] = seen.map(([row]) => row)
      assert.equal(first, second, 'her second mistake')
      assert.notEqual(seen[0][1], seen[1][1])
      assert.notEqual(third, first, 'and then the next person')
      assert.equal(fourth, first, 'and again from the top')
      await page.close()
    }
  },

  // ---- The Tab key and a click right after the last letter
  async typing({ open }) {
    for (const lang of ['en', 'ar']) {
      const page = await open({ lang })
      await take(page)
      await page.until(at('officeEn'))
      const [one, two] = lang === 'ar' ? ['officeAr', 'officeEn'] : ['officeEn', 'officeAr']
      for (const ms of [0, 120, 250]) {
        await page.run(`${at(one)}.focus(), ${at(one)}.select(), 1`)
        await page.type(`One ${ms}`)
        await wait(ms)
        await page.key('Tab')
        await page.type(`Two ${ms}`)
        await page.until(`zumala.store.doc.office.${one} === 'One ${ms}' && zumala.store.doc.office.${two}.endsWith('Two ${ms}')`, 3)
        assert.equal(await page.run(FOCUS), two)
      }
      // A press on a button right after it: the button does what it says, and the word is there before it
      await page.run(`${at(one)}.focus(), ${at(one)}.select(), 1`)
      await page.type('Pressed')
      await wait(100)
      await page.click(at('tab-greeting'))
      assert.deepEqual([...await view(page, 'tab'), await page.run(`zumala.store.doc.office.${one}`)], ['greeting', 'Pressed'])

      // Two words and two presses, one soon after the other: the clock of the first press does not end in the middle of the second.
      // Safari would forget the second one, because the button under it is drawn anew.
      for (const [word, tab] of [['First', 'card'], ['Second', 'greeting']]) {
        await page.play(({ store }) => store.show({ slip: 'look' }))
        await page.run(`${at(one)}.focus(), ${at(one)}.select(), 1`)
        await page.type(word)
        const { x, y } = await page.run(`(({ x, y, width, height }) => ({ x: x + width / 2, y: y + height / 2 }))(${at(`tab-${tab}`)}.getBoundingClientRect())`)
        const mouse = type => page.tell('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
        await page.run(`addEventListener('pointerdown', () => { ${word} = performance.now() }, { once: true }), 1`)
        await mouse('mousePressed')
        if (word === 'Second') {
          await page.until('performance.now() > First + 1050')
          assert.deepEqual(await page.run(`[performance.now() < Second + 950, zumala.store.doc.office.${one}]`), [true, 'First'], 'nothing is drawn anew under a press')
        }
        await mouse('mouseReleased')
        await wait(200)
        assert.deepEqual([...await view(page, 'tab'), await page.run(`zumala.store.doc.office.${one}`)], [tab, word])
      }

      // The same with a choice and with a tick
      await page.play(({ store }) => store.show({ slip: 'look' }))
      for (const [i, [act, isDone]] of [
        [`document.querySelector('[data-key="d-look-axis"]')`, `zumala.store.doc.settings.card.look === 'axis'`],
        [`document.querySelector('[data-key="details"]')`, `document.querySelector('.d-slip details').open`],
        [`document.querySelector('[data-key="colour-#1d6b57"]')`, `zumala.store.doc.settings.colour === '#1d6b57'`],
      ].entries()) {
        await page.run(`${at(one)}.focus(), ${at(one)}.select(), 1`)
        await page.type(`Chosen ${i}`)
        await wait(100)
        const { x, y } = await page.run(`(e => { e.scrollIntoView({ block: 'center' }); const { x, y, width, height } = e.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 } })(${act})`)
        for (const type of ['mousePressed', 'mouseReleased']) { await page.tell('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await wait(60) }
        await page.until(`${isDone} && zumala.store.doc.office.${one} === 'Chosen ${i}'`, 3)
      }
      await page.play(({ store }) => store.show({ tab: 'greeting' }))

      // Own words belong to the day for which they were typed, also when the next day is chosen at once
      const first = `document.querySelector('.d-slip input.input[lang]')`
      for (const day of ['national', 'founding']) {
        await page.run(`${at(`day-${day}`)}.click()`)
        await wait(60)
        await page.run(`${first}.focus(), ${first}.select(), 1`)
        await page.type(`For ${day}`)
        await page.click(at(`day-${day === 'national' ? 'founding' : 'adha'}`))
        await wait(60)
        assert.deepEqual(await page.play(({ store }) => [store.coming().day, Object.entries(store.doc.settings.texts).map(([place, words]) => `${place}: ${Object.values(words)}`)]),
          day === 'national' ? ['founding', ['greeting.national: For national']] : ['adha', ['greeting.national: For national', 'greeting.founding: For founding']])
      }

      // The words of a greeting, the second line of it, and back with an emptied field
      const words = `words-greeting${lang === 'ar' ? 'Ar' : 'En'}`
      const keys = await page.run(`[...document.querySelectorAll('.d-slip input.input')].map(e => e.dataset.key)`)
      assert.ok(keys.length > 1, keys.join())
      await page.run(`${at(keys[0])}.focus(), ${at(keys[0])}.select(), 1`)
      await page.type('All the best')
      await page.key('Tab')
      assert.equal(await page.run(FOCUS), keys[1], words)
      await page.key('Tab', { shift: true })
      await page.run(`${at(keys[0])}.select()`)
      await page.key('Delete')
      await page.key('Tab')
      await wait(50)
      assert.equal(await page.run(FOCUS), keys[1])
      assert.notEqual(await page.run(`${at(keys[0])}.value`), '', 'the usual words are back')

      // A certificate, and a number with its two buttons
      await page.play(({ store }) => { store.change({ settings: { ...store.doc.settings, certificate: { ...store.doc.settings.certificate, kind: 'attended' } } }); store.show({ tab: 'certificate' }) })
      const course = `certificate-course-${lang}`
      await page.run(`${at(course)}.focus()`)
      await page.type('Safety')
      await page.key('Tab')
      await wait(50)
      assert.notEqual(await page.run('document.activeElement.tagName'), 'BODY')
      await page.type('Again')
      await page.until(`JSON.stringify(zumala.store.doc.settings.certificate.facts).includes('Safety')`, 3)
      await page.play(({ store }) => { store.undo(); store.show({ tab: 'greeting' }); store.show({ part: { page: 'square', id: 'greetingEn' } }) })
      const [size] = await page.run(`[...document.querySelectorAll('.d-slip .stepper input')].map(e => e.dataset.key)`)
      const before = await page.run(`${at(size)}.value`)
      await page.run(`${at(size)}.focus(), ${at(size)}.select(), 1`)
      await page.type('100')
      await page.key('Tab')
      await wait(50)
      assert.notEqual(await page.run(`${at(size)}.value`), before)
      assert.notEqual(await page.run('document.activeElement.tagName'), 'BODY', 'also here the next control has the focus')
      await page.close()
    }
  },

  // ---- Two windows
  async windows({ open }) {
    const [a, b] = [await open({ visitor: 'Sara' }), await open({ visitor: 'Sara' })]
    for (const window of [a, b]) await window.tell('Emulation.setFocusEmulationEnabled', { enabled: true })
    await a.play(({ store }) => store.change({ people: [{ id: 'p1', nameEn: 'Sara Al-Own' }, { id: 'p2', nameEn: 'Omar Al-Own' }], sample: false }))
    await wait(700)
    await b.run(`dispatchEvent(new Event('focus'))`)
    await b.until('zumala.store.doc.people.length === 2')
    // Typed in one of them, and at once a click into the other, in the middle of the word
    await a.play(({ store }) => store.show({ slip: 'look' }))
    await a.run(`${at('officeEn')}.focus(), ${at('officeEn')}.select(), 1`)
    await a.type('Own Office')
    await a.run(`dispatchEvent(new Event('blur'))`)
    await b.run(`dispatchEvent(new Event('focus'))`)
    await b.until(`zumala.store.doc.office.officeEn === 'Own Office'`, 3)
    await b.play(({ store }) => store.change({ people: store.doc.people.map(person => ({ ...person, titleEn: 'Manager' })) }))
    await b.run(`dispatchEvent(new Event('blur'))`)
    await a.run(`dispatchEvent(new Event('focus'))`)
    await a.until(`zumala.store.doc.people[0].titleEn === 'Manager'`, 3)
    assert.equal(await a.run('zumala.store.doc.office.officeEn'), 'Own Office')

    // The form of a person is open in one, and the other one corrects the name
    await a.play(({ frame }) => frame.openPerson('p1', 'titleEn'))
    await a.type(' of all')
    await b.play(({ store }) => store.change({ people: store.doc.people.map(person => (person.id === 'p1' ? { ...person, nameEn: 'Sara Al-Hill' } : person)) }))
    await b.run(`dispatchEvent(new Event('blur'))`)
    await a.until(`zumala.store.doc.people[0].nameEn === 'Sara Al-Hill'`, 3)
    await a.click(at('form-save'))
    assert.deepEqual(await a.play(({ store }) => store.doc.people[0]), { id: 'p1', nameEn: 'Sara Al-Hill', titleEn: 'Manager of all' })
    await a.close()
    await b.close()
  },

  // ---- What this browser keeps cannot be read
  async kept({ open }) {
    const page = await open({ visitor: 'Lina' }), stored = `new Promise(done => {
      const opening = indexedDB.open('zumala')
      opening.onsuccess = () => {
        const asked = opening.result.transaction('kept').objectStore('kept').get('project')
        asked.onsuccess = () => { opening.result.close(); done(asked.result?.people.map(({ nameEn }) => nameEn).join() + asked.result?.format) }
      }
    })`
    await take(page)
    await wait(700)
    await page.run(`new Promise(done => {
      const opening = indexedDB.open('zumala')
      opening.onsuccess = () => {
        const all = opening.result.transaction('kept', 'readwrite').objectStore('kept'), asked = all.get('project')
        asked.onsuccess = () => { all.put({ ...asked.result, format: 2 }, 'project').onsuccess = () => { opening.result.close(); done(1) } }
      }
    })`)
    const comeBack = async () => { await page.reload(); await page.until('window.zumala') }, there = 'Sara Al-Own,Omar Al-Own,Lina Al-Own2'
    await comeBack()
    const { unreadable, anew } = TEXTS.en.notes
    assert.equal(await text(page, '.toast'), `${unreadable} ${anew}`)
    await page.play(({ store }) => store.change({ people: [{ id: 'p1', nameEn: 'Somebody Else' }], sample: false }))
    await wait(700)
    assert.equal(await page.run(stored), there, 'nothing is written over it')
    assert.equal(await text(page, '.toast'), `${unreadable} ${anew}`, 'and it is said again')
    await page.click(`document.querySelector('.toast .link')`)
    await wait(300)
    assert.match(await page.run(stored), /^Somebody Else/)
    await comeBack()
    assert.equal(await page.run('zumala.store.doc.people[0].nameEn'), 'Somebody Else')

    // Whatever a field takes is still there at the next visit
    await page.play(({ store }) => store.show({ tab: 'certificate' }))
    const reason = 'care '.repeat(240)
    await page.run(`${at('certificate-reason-en')}.focus()`)
    await page.tell('Input.insertText', { text: reason })
    await page.key('Tab')
    await wait(700)
    const typed = await page.run(`${at('certificate-reason-en')}.value`)
    assert.equal(typed.length, 1000)
    await comeBack()
    assert.equal(await page.run('zumala.store.doc.settings.certificate.facts.en.reason'), typed)
    assert.deepEqual(await page.play(({ store, frame }) => {
      store.show({ slip: 'look' })
      frame.openPerson('p1')
      return [...document.querySelectorAll('input:not([type]), input[type=text], textarea')].filter(e => e.maxLength < 0 && !e.matches('.f-catch, [data-key=search]')).map(e => e.dataset.key)
    }), [], 'every field says how much it takes')
    await page.close()
  },

  // ---- What the desk does without being asked
  async desk({ open }) {
    for (const lang of ['en', 'ar']) {
      // "About" is whole in the window, from every place
      for (const w of [1280, 1440, 1920]) {
        const page = await open({ lang, w })
        for (const tab of ['all', 'card', 'look']) {
          await page.play(({ store }, tab) => { store.show(tab === 'look' ? { slip: 'look' } : { tab }); store.show({ sheet: 'about' }) }, tab)
          await wait(300)
          const { left, right, bottom } = await page.run(`(({ left, right, bottom }) => ({ left, right, bottom }))(document.querySelector('.f-about').getBoundingClientRect())`)
          assert.ok(left >= 0 && right <= w && bottom <= 900, `${tab} at ${w}: ${left} to ${right}`)
          await page.play(({ store }) => store.show({ sheet: undefined }))
        }
        await page.close()
      }

      // The promise is as high as it will be while the paper gets wider, and the name is woven once
      const page = await open({ lang, still: false })
      await wait(900)
      assert.equal(await page.run(`document.querySelector('.d-band').className`), 'd-band')
      await page.click(at('look'))
      await wait(400)
      assert.equal(await page.run(`document.querySelector('.d-band').getAnimations().length`), 0)
      const heights = await page.run(`new Promise(done => {
        const seen = new Set(), end = performance.now() + 500
        ${at('tab-all')}.click()
        const look = () => {
          const promise = document.querySelector('.f-hello h1')
          if (promise) seen.add(promise.offsetHeight)
          if (performance.now() < end) requestAnimationFrame(look)
          else done([[...seen], document.querySelector('.d-band').getAnimations().length])
        }
        look()
      })`)
      assert.equal(heights[0].length, 1, `the promise jumps: ${heights[0]}`)
      assert.equal(heights[1], 0, 'the same name is not woven again')
      await page.play(({ store }) => store.show({ person: store.doc.people[1].id }))
      assert.equal(await page.run(`document.querySelector('.d-band').getAnimations().length`), 1, 'another one is')

      // Nobody stops in a preview, and Ctrl Y goes forward
      const links = `[...document.querySelectorAll('.d-stage iframe')].flatMap(e => [...e.contentDocument.querySelectorAll('a')].map(a => a.tabIndex))`
      await page.until(`${links}.length > 2`)
      assert.ok(await page.run(`${links}.every(index => index === -1)`))
      await page.click(at('samples-gone'))
      await page.key('z', { ctrl: true })
      assert.equal(await page.play(({ store }) => store.doc.people.length), 2)
      await page.key('y', { ctrl: true })
      assert.equal(await page.play(({ store }) => store.doc.people.length), 0)

      // One typed name: it stands in the list, and nothing is asked about it
      await page.click(at('empty-type'))
      await page.type('Sara Al-Own')
      await page.click(at('form-save'))
      await wait(400)
      assert.equal(await page.run(`document.querySelectorAll('.f-line').length`), 0)
      await page.close()
    }
    const certificate = await open()
    await certificate.click(at('tab-certificate'))
    assert.equal(await certificate.run(`${at('certificate-signer')}.selectedOptions[0].innerText`), 'Ziad Al-Farran, General Manager')
    await certificate.close()
  },
}

const wanted = process.argv.slice(2)
try {
  await onStage(async stage => {
    for (const [name, act] of Object.entries(chapters)) {
      if (wanted.length && !wanted.includes(name)) continue
      await act(stage)
      console.log(`${name}: passed`)
    }
  }, { two: true })
} finally { await rm(folder, { recursive: true, force: true }) }
