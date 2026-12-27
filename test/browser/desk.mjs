// The desk as an office uses it: the greeting first and its download, then the signature, the card, the colours and one changed part.
// What is seen has to be what goes out, so the preview, the copied code, the picture and the page of the PDF are held against each other.
//   node test/browser/desk.mjs                 everything
//   node test/browser/desk.mjs second parts    only these chapters, by the names below
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TEXTS } from '../../src/app/texts.ts'
import { FILE_NAMES, sentence } from '../../src/lib/index.ts'
import { SAMPLE_PEOPLE } from '../files/thirty.ts'
import { openZip } from '../../src/lib/zip.ts'
import { onStage } from './stage.mjs'

const en = TEXTS.en, ar = TEXTS.ar, HANDOUT = en.sheets.handout, READY = en.sheets.ready
const folder = await mkdtemp(join(tmpdir(), 'zumala-desk-'))
const settled = page => page.run('new Promise(done => setTimeout(done, 250))')
const show = async (page, view) => { await page.play(({ store }, view) => store.show(view), view); await settled(page) }
const doc = (page, code) => page.run(`(({ people, office, settings, given }) => ${code})(zumala.store.doc)`)
/** The control with this name inside of the part of the page that a style names. */
const within = (page, name, find) => page.control(name, `document.querySelector('${find}')`)
const press = async (page, name, find = '.desk') => { await page.click(within(page, name, find)); await settled(page) }
/** What somebody reads there. */
const said = (page, find) => page.run(`document.querySelector('${find}').innerText.replaceAll('\u00a0', ' ')`)
const keyed = key => `document.querySelector('[data-key="${key}"]')`

/** How different two pictures are, from 0 to 255 for each point. The second one is drawn in the size of the first. */
const APART = `async (canvas, png, cut = 0) => {
  const image = new Image()
  image.src = 'data:image/png;base64,' + png
  await image.decode()
  const [w, h] = [Math.round(canvas.width / 4), Math.round(canvas.height / 4)]
  const [a, b] = [canvas, image].map(one => {
    const small = Object.assign(document.createElement('canvas'), { width: w, height: h }), pen = small.getContext('2d', { willReadFrequently: true })
    pen.imageSmoothingQuality = 'high'
    pen.drawImage(one, 0, 0, w, h)
    return pen.getImageData(0, 0, w, h).data
  })
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i])
  return sum / a.length
}`
const apart = (page, find, png) => page.run(`(${APART})(document.querySelector('${find}'), '${Buffer.from(png).toString('base64')}')`)

/** Unpacks a ZIP the way the computer of an office does it. */
async function unpack(data, name) {
  const file = join(folder, `${name}.zip`), to = join(folder, name)
  await writeFile(file, data)
  await mkdir(to)
  if (process.platform === 'darwin') execFileSync('/usr/bin/ditto', ['-x', '-k', file, to])
  else execFileSync('unzip', ['-q', file, '-d', to])
  const names = (await readdir(to, { recursive: true, withFileTypes: true })).filter(entry => entry.isFile())
    .map(({ parentPath, name }) => join(parentPath, name).slice(to.length + 1).normalize('NFC'))
  return { names: names.sort(), read: name => readFile(join(to, name)) }
}
/** A click on a painted part. The element with its name is for the keyboard, and the hand presses the picture through it. */
async function touch(page, find) {
  const [x, y] = await page.run(`(({ x, y, width, height }) => [x + width / 2, y + height / 2])(${find}.getBoundingClientRect())`)
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await page.tell('Input.dispatchMouseEvent', { type, x, y, ...(type !== 'mouseMoved' && { button: 'left', clickCount: 1 }) })
  }
  await settled(page)
}
const logo = name => fileURLToPath(new URL(`../files/logos/${name}`, import.meta.url))
const pagesIn = pdf => pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)?.length
/** Opens the sheet, sets the ticks, and takes the file. */
async function download(page, ticks = {}, t = en) {
  await page.play(({ desk }) => desk.handOut())
  await page.until(`document.querySelector('.d-sheet')`)
  if (await page.run(`!!${keyed('again')}`)) await page.click(keyed('again'))
  for (const [entry, on] of Object.entries(ticks)) if (await page.run(`${keyed(`give-${entry}`)}.checked`) !== on) await page.click(keyed(`give-${entry}`))
  const file = page.file()
  await page.click(keyed('go'))
  const made = await file
  await page.until(`document.querySelector('.d-sheet h2').textContent === ${JSON.stringify(t.sheets.ready.h)}`)
  return made
}
const ONLY = { page: false, cards: false, greetings: false, folders: false, project: false }

const CHAPTERS = {
  /** Ten seconds after somebody has come: what the greeting is, how it is changed, and how it is saved. */
  async greeting({ open }) {
    const page = await open()
    await press(page, en.tabs.greeting)
    const g = en.slips.greeting, canvas = '.d-large canvas'
    // what is seen is what is saved
    const one = page.file()
    await page.click(within(page, g.save, '.d-foot'))
    const { name, data } = await one
    assert.equal(name, '0102 Huda Al-Warraq هدى الوراق, Ramadan.png')
    assert.ok(await apart(page, canvas, data) < 2.5, `the picture differs from the preview by ${await apart(page, canvas, data)}`)
    const all = page.file()
    await page.click(within(page, g.saveAll(30), '.d-foot'))
    const zip = await unpack((await all).data, 'greetings')
    assert.equal(zip.names.length, 30)
    assert.ok(zip.names.every(name => name.endsWith(', Ramadan.png')))
    assert.deepEqual(await zip.read(name), Buffer.from(data), 'one alone is the same as among all')

    const picture = () => page.run(`document.querySelector('${canvas}').toDataURL()`)
    // every look and every day changes the picture
    const seen = new Set([await picture()])
    for (const look of ['picture', 'scene', 'words', 'cloth']) { await page.click(keyed(`d-greeting-${look}`)); await settled(page); seen.add(await picture()) }
    assert.equal(seen.size, 4, 'four looks')
    for (const day of ['founding', 'fitr', 'adha', 'national']) { await page.click(keyed(`day-${day}`)); await settled(page); seen.add(await picture()) }
    assert.equal(seen.size, 8, 'five days')
    // own words stay with their day
    await page.click(keyed('words-greetingAr'), 3)
    await page.run(`${keyed('words-greetingAr')}.select()`)
    await page.type('وطننا بخير ')
    await page.until(`zumala.store.doc.settings.texts['greeting.national']?.greetingAr === 'وطننا بخير '`)
    assert.equal(await page.run(`${keyed('words-greetingAr')}.value`), 'وطننا بخير ', 'a blank at the end stays while somebody types')
    await page.click(keyed('day-ramadan'))
    await settled(page)
    assert.equal(await page.run(`${keyed('words-greetingAr')}.value`), 'مبارك عليكم الشهر')
    assert.equal(await doc(page, 'settings.greeting.day'), undefined, 'the next occasion is no choice, so the one after it can follow')
    // an empty line brings the usual words back, but only when the field is left
    await page.click(keyed('day-national'))
    await settled(page)
    await page.click(keyed('words-greetingAr'))
    await page.run(`${keyed('words-greetingAr')}.select()`)
    await page.key('Backspace')
    await page.run('new Promise(done => setTimeout(done, 500))')
    assert.equal(await page.run(`${keyed('words-greetingAr')}.value`), '')
    await page.click(keyed('words-greetingEn'))
    await settled(page)
    assert.equal(await page.run(`${keyed('words-greetingAr')}.value.length > 5 && !zumala.store.doc.settings.texts['greeting.national'].greetingAr`), true)
    // the second set and back
    await page.click(keyed('day-ramadan'))
    await settled(page)
    await press(page, g.otherWords)
    assert.notEqual(await page.run(`${keyed('words-greetingAr')}.value`), 'مبارك عليكم الشهر')
    await press(page, g.otherWords)
    assert.equal(await page.run(`${keyed('words-greetingAr')}.value`), 'مبارك عليكم الشهر')
    // the date after the moon was seen, and back
    await press(page, g.dateChange)
    await page.play(({ store }) => store.change({ settings: { ...store.doc.settings, greeting: { ...store.doc.settings.greeting, dates: { ramadan: '2027-02-09' } } } }))
    await settled(page)
    assert.match(await said(page, '.d-days label:first-child'), /9 February, in 47 days/)
    await press(page, g.dateBack)
    assert.match(await said(page, '.d-days label:first-child'), /8 February, in 46 days/)
    // everybody gets the photo, the shape, the handwriting and the colours
    for (const [act, where] of [['part-square-photo', "changes['greeting.cloth'].photo.hidden === false"], ['d-colours-day', 'greeting.dayColours'], ['d-shape-upright', "greeting.shape === 'upright'"], ['d-version-greeting-en', "greeting.version === 'en'"]]) {
      const before = await picture()
      await page.click(keyed(act))
      await settled(page)
      await page.until(`zumala.store.doc.settings.${where}`)
      assert.notEqual(await picture(), before, `${act} changes nothing`)
    }
    console.log('The greeting: seen, saved and changed.')
  },

  /** The code that is copied is the code that is seen, that lies in the folder and that stands in the message. */
  async signature({ open }) {
    const page = await open()
    await press(page, en.tabs.signature)
    await page.run(`window.copied = [], window.addEventListener('copy', event => copied.push(event.clipboardData.getData('text/html')))`)
    await page.click(keyed('copy'))
    await page.until('copied.length')
    const code = await page.run('copied.at(-1)')
    assert.match(code, /Huda Al-Warraq/)
    assert.equal(await page.run(`${keyed('copy')}.innerText.trim()`), en.copiedShort)
    const seen = await page.run(`(html => { const body = document.createElement('div'); body.innerHTML = html; return body.innerHTML === document.querySelector('.d-letter iframe').contentDocument.body.innerHTML.replaceAll(' tabindex="-1"', '') })(${JSON.stringify(code)})`)
    assert.ok(seen, 'the preview shows other code than what was copied')
    await page.run('copied.length = 0')
    await page.click(keyed('copy-message'))
    await page.until('copied.length')
    assert.ok((await page.run('copied.at(-1)')).includes(code.replace(/^\s*<!--[^]*?-->/, '').slice(0, 2000)), 'the message holds another signature')
    const file = page.file()
    await page.play(({ desk }) => desk.handOut('p2'))
    const { name, data } = await file
    assert.equal(name, 'Huda Al-Warraq.zip')
    const zip = await unpack(data, 'huda'), mail = zip.names.find(name => name.endsWith('Signature.htm'))
    assert.ok((await zip.read(mail)).toString().includes(code), 'the file holds another signature')
    // each tick changes all people, and what one person gets can differ
    const row = () => page.run(`document.querySelector('.d-letter iframe').contentDocument.body.innerText`)
    await page.click(keyed('part-undefined-mobile'))
    await settled(page)
    assert.doesNotMatch(await row(), /\+966/)
    await page.click(keyed('next'))
    await settled(page)
    assert.match(await row(), /Majed Al-Khayyat/)
    assert.doesNotMatch(await row(), /\+966/, 'the next person still has a number')
    await page.click(keyed('different'))
    await settled(page)
    await page.click(keyed('d-version-person-en'))
    await settled(page)
    assert.doesNotMatch(await row(), /ماجد/)
    await page.click(keyed('different'))
    await settled(page)
    assert.match(await row(), /ماجد/)
    console.log('The signature: one code in the preview, on the clipboard, in the message and in the folder.')
  },

  /** Look, colour and logo hold for all pieces, and one changed part for every card. */
  async parts({ open }) {
    const page = await open()
    await press(page, en.tabs.card)
    const front = '[data-side=front]', place = id => page.run(`(({ w, h, x, y }) => [x, y, w, h].map(n => +n.toFixed(2)))(zumala.files['src/lib/click.ts'].frameOf(zumala.store.pages(zumala.store.doc.people.find(({ id }) => id === zumala.store.view.person)).find(({ design }) => design.part === 'front').page, '${id}'))`)
    await touch(page, keyed('grip-front-nameAr'))
    await settled(page)
    assert.deepEqual(await page.run('zumala.store.view.part'), { page: 'front', id: 'nameAr' })
    const before = await place('nameAr')
    await page.run(`${keyed('grip-front-nameAr')}.focus()`)
    for (let i = 0; i < 3; i++) await page.key('ArrowDown')
    await settled(page)
    assert.ok(Math.abs((await place('nameAr'))[1] - before[1] - 0.3) < 0.02, 'three steps of 0.1 mm')
    assert.equal(await page.run('document.activeElement.dataset.key'), 'grip-front-nameAr', 'the focus stays on the part')
    await page.click(keyed('next'))
    await settled(page)
    assert.ok((await doc(page, "settings.changes['card.weave.front'].nameAr.dy")) > 0.29, 'the change is not on the next card')
    // never out of the safe area, however long somebody presses
    await page.run(`${keyed('grip-front-nameAr')}.focus()`)
    for (let i = 0; i < 60; i++) await page.key('ArrowLeft', 'Shift')
    assert.ok((await place('nameAr'))[0] >= 3, String(await place('nameAr')))
    // by hand
    await page.click(keyed('reset'))
    await settled(page)
    const [x, y] = await place('nameAr')
    await page.drag(keyed('grip-front-nameAr'), 0, 30)
    await settled(page)
    const [x2, y2] = await place('nameAr')
    assert.ok(y2 > y + 0.5 && Math.abs(x2 - x) < 0.2, `pulled from ${[x, y]} to ${[x2, y2]}`)
    // a button that can be pressed changes what is seen
    const picture = () => page.run(`document.querySelector('${front}').parentElement.querySelector('canvas').toDataURL()`)
    for (const id of ['nameAr', 'nameEn', 'titleEn', 'number', 'logo']) {
      await show(page, { part: { page: 'front', id } })
      for (const key of ['size−', 'size+', 'top−', 'top+', 'side−', 'side+']) {
        if (!await page.run(`!!${keyed(key)} && !${keyed(key)}.disabled`)) continue
        const old = await picture()
        await page.click(keyed(key))
        await settled(page)
        assert.notEqual(await picture(), old, `${key} of ${id} does nothing`)
      }
    }
    await page.click(keyed('hide'))
    await settled(page)
    assert.equal(await page.run('zumala.store.view.slip'), 'card', 'a hidden part has no slip')
    await page.click(keyed('unhide'))
    await settled(page)
    assert.equal(await doc(page, "settings.changes['card.weave.front'].logo?.hidden"), undefined)
    await touch(page, keyed('grip-front-photo'))
    await settled(page)
    assert.equal(await page.run('zumala.store.view.slip'), 'crop')
    await page.key('Escape')
    await settled(page)
    assert.equal(await page.run('zumala.store.view.slip'), 'card')
    // a wish of 120 letters
    await page.play(({ store }) => store.change({ settings: { ...store.doc.settings, texts: { 'greeting.ramadan': { greetingEn: 'We wish you and your families a blessed month full of kindness, health and peace, from all of us at Ghaima Shades in Riyadh' } } } }))
    await show(page, { tab: 'greeting' })
    await show(page, { part: { page: 'square', id: 'greetingEn' } })
    for (const key of ['size−', 'size+']) {
      if (await page.run(`${keyed(key)}.disabled`)) continue
      const old = await page.run(`document.querySelector('.d-large canvas').toDataURL()`)
      await page.click(keyed(key))
      await settled(page)
      assert.notEqual(await page.run(`document.querySelector('.d-large canvas').toDataURL()`), old, `${key} of a long wish does nothing`)
    }
    console.log('One part: clicked, pulled, moved with keys, hidden and brought back, for everybody.')
  },

  /** Everything that is set once. */
  async look({ open }) {
    const page = await open()
    await press(page, en.look)
    const cards = () => page.run(`[...document.querySelectorAll('.d-three canvas')].map(one => one.toDataURL().length + one.toDataURL().slice(-400)).join()`)
    for (const key of ['d-look-axis', 'd-look-letter', 'd-look-weave', 'colour-#1d6b57', 'colour-#e3a51d', 'plate']) {
      const old = await cards()
      await page.click(keyed(key))
      await settled(page)
      if (key !== 'plate') assert.notEqual(await cards(), old, `${key} changes nothing`)
    }
    assert.match(await said(page, '.d-slip'), /so the letters turn dark/)
    await page.choose(keyed('logo'), logo('white-box.jpg'))
    await page.until(`zumala.store.doc.settings.colour !== '#e3a51d'`)
    await settled(page)
    assert.match(await said(page, '.d-slip'), /The white box around it is gone[^]*The first two come from your logo/)
    assert.equal(await page.play(({ store }) => { store.undo(); return store.doc.settings.colour }), '#e3a51d', 'one step back')
    await page.click(keyed('officeEn'))
    await page.run(`${keyed('officeEn')}.select()`)
    await page.type('Noor Clinics')
    await page.until(`zumala.store.doc.office.officeEn === 'Noor Clinics'`)
    console.log('Logo and colour: set once, seen on every piece.')
  },

  /** Seven styles, in both slips that offer them. On a phone they are one row, and it stays where a finger has pushed it. */
  async styles({ open }) {
    const names = ['weave', 'axis', 'letter', 'awning', 'lines', 'band', 'quiet']
    const tiles = page => page.run(`[...document.querySelectorAll('[name=d-look]')].map(one => (({ x, y, width, height }) => ({ look: one.value, x, y, width, height }))(one.getBoundingClientRect()))`)
    for (const [lang, t] of [['en', en], ['ar', ar]]) {
      const page = await open({ lang })
      for (const slip of ['look', 'card']) {
        await show(page, slip === 'look' ? { slip } : { tab: slip })
        const places = await tiles(page)
        assert.deepEqual(places.map(({ look }) => look), names)
        assert.equal(new Set(places.map(({ y }) => Math.round(y))).size, 2, 'two rows')
        const seen = new Set()
        for (const look of [...names.slice(1), 'weave']) {
          await page.click(keyed(`d-look-${look}`))
          await settled(page)
          assert.deepEqual(await doc(page, '[settings.card.look, settings.signature.look]'), [look, look], 'the style holds for both pieces')
          assert.ok((await said(page, '.d-slip')).includes(t.slips.look.notes[look]), `the sentence about ${look}`)
          seen.add(await page.run(`document.querySelector('.desk [data-side=front], .d-the-front').closest('figure').querySelector('canvas').toDataURL()`))
        }
        assert.equal(seen.size, 7, `${seen.size} cards for seven styles in the slip ${slip}`)
      }
      await page.close()
      const phone = await open({ lang, w: 390, h: 844, mobile: true })
      for (const view of [{ tab: 'card' }, { slip: 'look' }]) {
        await show(phone, view)
        const places = await tiles(phone), x = async look => (await tiles(phone)).find(one => one.look === look).x
        assert.equal(new Set(places.map(({ y }) => Math.round(y))).size, 1, 'one row')
        assert.ok(places.every(({ width, height }) => width >= 44 && height >= 44), 'large enough for a finger')
        const isInSight = ({ x, width }) => x >= 0 && x + width <= 390
        assert.ok(places.some(one => !isInSight(one) && one.x < 390 && one.x + one.width > 0), 'one is cut off, so everybody sees that there are more')
        await phone.run(`${keyed('d-look-band')}.closest('.d-styles').scrollLeft = ${lang === 'ar' ? -300 : 300}`)
        await settled(phone)
        const before = await x('band')
        await phone.run(`${keyed('d-look-band')}.click()`) // without the focus, as Safari does it
        await settled(phone)
        assert.equal(await doc(phone, 'settings.card.look'), 'band')
        assert.ok(Math.abs(await x('band') - before) < 1, 'the row jumps')
        await phone.play(({ store }) => store.undo())
        await settled(phone)
        assert.ok(isInSight((await tiles(phone)).find(({ look }) => look === 'weave')), 'what Undo chooses comes into sight')
        await phone.play(({ store }) => store.redo())
        await show(phone, { sheet: 'handout' })
        await show(phone, { sheet: undefined })
        await show(phone, view)
        assert.ok(isInSight((await tiles(phone)).find(({ look }) => look === 'band')), 'the chosen one is in sight when the slip opens')
        await phone.play(({ store }) => { while (store.undo()); })
      }
      await phone.close()
    }
    console.log('Seven styles in both slips, and one row on a phone that stays where it is.')
  },

  /** Upright or wide: another page, with changes of its own, and everything that says a size says the new one. */
  async format({ open }) {
    for (const [lang, t] of [['en', en], ['ar', ar]]) {
      const page = await open({ lang }), c = t.slips.card
      const format = () => page.run(`document.querySelector('[name=d-format]:checked').value`)
      const change = look => doc(page, `Object.keys(settings.changes).filter(key => key.startsWith('card.${look}'))`)
      const front = () => page.play(({ store }) => {
        const { page } = store.pages(store.doc.people[1]).find(({ design }) => design.part === 'front'), name = page.items.find(({ id }) => id === 'nameAr')
        return [page.w > page.h ? 'wide' : 'upright', name?.box.y] // the name on Axis is in two parts
      })
      const foot = async () => (await said(page, '.d-foot')).replace(/[\u2066-\u2069]/g, '')
      const sizeOf = (w, h) => c.size(w, h).replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ')
      await press(page, t.tabs.card)
      assert.equal(await format(), 'upright')
      assert.ok((await foot()).startsWith(sizeOf(54, 85.6)), await foot())
      const [, asDesigned] = await front()
      await page.click(within(page, c.formats.wide, '.d-slip'))
      await settled(page)
      assert.equal((await front())[0], 'wide')
      assert.ok((await foot()).startsWith(sizeOf(85.6, 54)), await foot())
      await page.until(`(({ offsetWidth, offsetHeight }) => offsetWidth > offsetHeight)(${keyed('d-look-weave')}.nextSibling.querySelector('canvas'))`)
      // By hand on the wide page, and the upright one is as it was
      await page.run(`${keyed('grip-front-nameAr')}.focus()`)
      await page.key('Enter')
      await settled(page)
      for (let i = 0; i < 5; i++) await page.key('ArrowDown')
      await settled(page)
      await page.key('Escape')
      await settled(page)
      assert.deepEqual(await change('weave'), ['card.weave.wide.front'])
      const [, moved] = await front()
      await page.click(keyed('d-format-upright'))
      await settled(page)
      assert.deepEqual(await front(), ['upright', asDesigned], 'the change on the wide card has moved the name on the upright one')
      await page.click(keyed('d-format-wide'))
      await settled(page)
      assert.deepEqual(await front(), ['wide', moved], 'the change is still there')
      // The sheet for handing out and the PDF
      await page.play(({ desk }) => desk.handOut())
      await settled(page)
      assert.ok((await said(page, '.d-sheet')).includes(t.sheets.handout.cards.p(30, 85.6, 54, false).replaceAll('\u00a0', ' ')))
      if (lang === 'en') {
        const zip = await unpack((await download(page, { ...ONLY, cards: true })).data, 'wide')
        const box = /\/TrimBox\s*\[([^\]]+)\]/.exec((await zip.read(zip.names[0])).toString('latin1'))[1].trim().split(/\s+/).map(n => +n * 25.4 / 72)
        assert.deepEqual([(box[2] - box[0]).toFixed(1), (box[3] - box[1]).toFixed(1)], ['85.6', '54.0'])
      }
      await show(page, { tab: 'card' })
      // What somebody has picked stays with another style, also when it is the one that the style before had by itself
      for (const picked of ['wide', 'upright']) {
        await page.click(keyed(`d-format-${picked}`))
        await settled(page)
        for (const look of ['axis', 'letter', 'awning', 'quiet', 'weave']) {
          await page.click(keyed(`d-look-${look}`))
          await settled(page)
          assert.deepEqual([await format(), (await front())[0]], [picked, picked], `${look} takes the format back`)
        }
      }
      await page.close()
      // Nobody has picked one: each style has its own
      const fresh = await open({ lang })
      await press(fresh, t.tabs.card)
      for (const [look, own] of [['axis', 'wide'], ['letter', 'upright'], ['lines', 'upright']]) {
        await fresh.click(keyed(`d-look-${look}`))
        await settled(fresh)
        assert.equal(await fresh.run(`document.querySelector('[name=d-format]:checked').value`), own)
        assert.equal(await doc(fresh, 'settings.card.format'), undefined)
      }
      await fresh.close()
    }
    console.log('Upright or wide: chosen, kept, changed by hand, and said on the sheet.')
  },

  /** The code on the back, and what it means for the office. */
  async code({ open }) {
    const MB = async page => { await page.until(`document.querySelectorAll('.d-size').length > 3`); return page.run(`parseFloat(${keyed('give-cards')}.closest('section').querySelector('.d-size').textContent.replace(/[^\\d.]/g, ''))`) }
    for (const [lang, t] of [['en', en], ['ar', ar]]) {
      const page = await open({ lang }), c = t.slips.card
      const slip = () => said(page, '.d-slip')
      const code = person => page.play(({ store }, person) => {
        const { page } = store.pages(store.doc.people.find(({ id }) => id === person)).find(({ design }) => design.part === 'back')
        return JSON.stringify(page.items.filter(({ kind }) => kind === 'code'))
      }, person)
      const back = () => page.run(`document.querySelector('[data-side=back]').closest('figure').querySelector('canvas').toDataURL()`)
      const spoken = () => page.run(`document.querySelector('[data-side=back]').closest('figure').querySelector('canvas').getAttribute('aria-label')`)
      await press(page, t.tabs.card)
      const none = await back()
      assert.equal(await page.run(`document.querySelector('[name=d-code]:checked').value`), 'none')
      assert.equal(await code('p2'), '[]')
      await page.play(({ desk }) => desk.handOut())
      const once = await MB(page)
      await show(page, { tab: 'card' })
      await page.click(within(page, c.codes.web, '.d-slip'))
      await settled(page)
      assert.notEqual(await back(), none)
      assert.equal(await code('p2'), await code('p4'), 'one back for everybody')
      assert.equal(await spoken(), t.pictureOf.backWeb)
      assert.ok(!(await slip()).includes(c.ownBack) && !(await slip()).includes(c.seen), 'an address of a website is no secret')
      await page.click(within(page, c.codes.contact, '.d-slip'))
      await settled(page)
      assert.notEqual(await code('p2'), await code('p4'), 'each card has its own back')
      assert.equal(await spoken(), t.pictureOf.backContact(lang === 'en' ? 'Huda Al-Warraq' : 'هدى الوراق'))
      assert.ok((await slip()).includes(`${c.ownBack} ${c.seen}`))
      await page.shot(`card-with-contact-${lang}`)
      // Whoever makes it too small for a phone is told so in the same place
      const { reason, help } = sentence({ code: 'code.small', field: 'card', sure: false })
      await show(page, { part: { page: 'back', id: 'code' } })
      for (let i = 0; i < 12; i++) await page.click(keyed('size−'))
      await page.until(`document.querySelector('.d-remark')?.innerText === ${JSON.stringify(`${reason[lang]} ${help[lang]}`)}`)
      await page.click(keyed('reset'))
      await settled(page)
      // Hidden like any other part, it is not chosen any more: what made room for it comes back, and nothing stays that nobody can see
      await page.click(keyed('hide'))
      await settled(page)
      assert.deepEqual([await doc(page, `[settings.card.code ?? 'none', JSON.stringify(settings.changes['card.weave.back'] ?? {})]`), await back()], [['none', '{}'], none])
      assert.equal(await page.run(`document.querySelector('[name=d-code]:checked').value`), 'none')
      await page.play(({ store }) => store.undo())
      await settled(page)
      assert.notEqual(await code('p2'), '[]', 'Undo brings it back')
      await show(page, { part: undefined })
      await page.play(({ desk }) => desk.handOut())
      const each = await MB(page)
      assert.ok(each > once * 1.2, `every back is a picture of its own, and the sheet says ${each} instead of ${once} MB`)
      const size = (await download(page, { ...ONLY, cards: true }, t)).data.length / 1e6
      assert.ok(Math.abs(size / each - 1) < 0.25, `the sheet has said ${each} MB, and the file has ${size.toFixed(1)}`)
      await show(page, { tab: 'card' })
      await page.click(within(page, c.codes.none, '.d-slip'))
      await settled(page)
      assert.equal(await back(), none, 'without a code it is the back of 1.0')

      // Nobody has written down a web address
      await page.click(keyed('d-code-web'))
      await page.play(({ store }) => { const { web: _, ...office } = store.doc.office; store.change({ office }) })
      await settled(page)
      assert.equal(await page.run(`${keyed('d-code-web')}.disabled`), true)
      assert.equal(await code('p2'), '[]', 'a code that leads nowhere')
      assert.equal(await spoken(), t.pictureOf.back)
      await page.shot(`card-without-web-${lang}`)
      await page.run(`${keyed('no-web')}.focus()`)
      assert.equal(await page.run('document.activeElement.innerText'), c.noWeb)
      await page.key('Enter')
      await settled(page)
      assert.equal(await page.run('document.activeElement.dataset.key'), 'web', 'the sentence leads to the field')
      const [top, bottom, high] = await page.run(`(({ top, bottom }) => [top, bottom, innerHeight])(document.activeElement.getBoundingClientRect())`)
      assert.ok(top > 64 && bottom < high, 'and the field is in sight')
      await page.type('ghaima.example.com')
      await page.key('Tab')
      await settled(page)
      await show(page, { tab: 'card' })
      assert.deepEqual(await page.run(`[${keyed('d-code-web')}.disabled, ${keyed('d-code-web')}.checked, !!${keyed('no-web')}]`), [false, true, false])
      assert.notEqual(await code('p2'), '[]', 'the code is there as soon as there is an address')
      await page.close()
    }
    console.log('The code on the back: what is in it, what it means, and the way to a missing web address.')
  },

  /** Three kinds of letters and three shapes. */
  async letters({ open }) {
    for (const [lang, t] of [['en', en], ['ar', ar]]) {
      const page = await open({ lang }), g = t.slips.greeting, picture = () => page.run(`document.querySelector('.d-large canvas').toDataURL()`)
      const isLoaded = family => page.run(`[...document.fonts].some(({ family, status }) => family.includes('${family}') && status === 'loaded')`)
      const slip = name => within(page, name, '.d-slip')
      await press(page, t.tabs.greeting)
      const usual = await picture()
      assert.ok(!await isLoaded('Kufi') && !await isLoaded('Ruqaa'), 'whoever keeps the usual letters loads no others')
      const seen = new Set([usual])
      for (const [kind, family] of [['kufi', 'Kufi'], ['hand', 'Ruqaa']]) {
        await page.click(slip(g.kinds[kind]))
        await page.until(`zumala.store.doc.settings.greeting.letters === '${kind}'`)
        await settled(page)
        assert.ok(await isLoaded(family))
        seen.add(await picture())
      }
      assert.equal(seen.size, 3)
      // Whoever is quicker than a font gets what was pressed last
      await page.run(`{ const load = document.fonts.load.bind(document.fonts); document.fonts.load = async (...given) => { await new Promise(done => setTimeout(done, 300)); return load(...given) } }`)
      await page.click(slip(g.kinds.kufi))
      await page.click(slip(g.kinds.usual))
      await page.run('new Promise(done => setTimeout(done, 700))')
      assert.equal(await doc(page, 'settings.greeting.letters'), undefined)
      assert.equal(await picture(), usual)

      const sheet = async () => { await page.play(({ desk }) => desk.handOut()); await settled(page); const text = await said(page, '.d-sheet'); await show(page, { tab: 'greeting' }); return text }
      for (const [shape, h] of [['chat', 1350], ['upright', 1920], ['square', 1080]]) {
        await page.click(slip(g.shapes[shape]))
        await settled(page)
        const [w, high] = await page.run(`(({ width, height }) => [width, height])(document.querySelector('.d-large canvas'))`)
        assert.ok(Math.abs(high / w - h / 1080) < 0.01, `${shape}: ${w} × ${high}`)
        assert.ok((await said(page, '.d-foot')).includes(g.size(1080, h).replaceAll('\u00a0', ' ')))
        assert.ok((await sheet()).includes(t.sheets.handout.greetings.p(30, 1080, h).replaceAll('\u00a0', ' ')), `the sheet says another size for ${shape}`)
        const one = page.file()
        await page.click(keyed('save'))
        const { name, data } = await one, size = new DataView(data.buffer, data.byteOffset + 16, 8)
        assert.deepEqual([size.getUint32(0), size.getUint32(4)], [1080, h])
        assert.ok(!name.includes(FILE_NAMES[lang].chat), 'one shape alone needs no name for it')
      }
      await page.close()
    }
    console.log('Three kinds of letters and three shapes, from the press to the file.')
  },

  /** The ZIP with everything, opened with the tools of this computer. */
  async everything({ open }) {
    for (const [lang, t] of [['en', en], ['ar', ar]]) {
      const page = await open({ lang })
      await page.play(({ store }) => store.change({ settings: { ...store.doc.settings, certificate: { ...store.doc.settings.certificate, people: ['p2', 'p4'] } } }))
      const every = { page: true, cards: true, greetings: true, folders: lang === 'en', certificates: true, project: true, poster: true, contacts: true, list: true }
      await page.run(`window.longest = 0; let last = performance.now(); (function beat() { const now = performance.now(); longest = Math.max(longest, now - last); last = now; setTimeout(beat) })()`)
      await page.play(({ desk }) => desk.handOut())
      await page.until(`document.querySelectorAll('.d-size').length > 5`)
      await page.run('longest = 0')
      const size = await said(page, '.d-go span')
      const alone = page.file()
      await page.click(keyed('see'))
      const staffPage = await alone
      assert.equal(staffPage.name, `${FILE_NAMES[lang].page}.html`)
      assert.match(Buffer.from(staffPage.data).toString(), /^<!DOCTYPE html>[^]*ghaima|^<!DOCTYPE html>[^]*غيمة/i)
      assert.ok((await said(page, '.toast')).includes(staffPage.name))
      const { name, data } = await download(page, every, t)
      assert.ok(await page.run('longest') < 200, `the page stood still for ${await page.run('longest')} ms`)
      assert.equal(name, `${lang === 'en' ? 'Ghaima Shades' : 'غيمة للمظلات'} 2026-12-24.zip`)
      const zip = await unpack(data, `everything-${lang}`), names = FILE_NAMES[lang], office = lang === 'en' ? 'Ghaima Shades' : 'غيمة للمظلات'
      const folders = every.folders ? 1 : 0
      for (const file of [
        `1 ${names.forColleagues}/${names.page}.html`, `2 ${names.forPrinter}/${names.cards}.pdf`, `2 ${names.forPrinter}/${names.poster}.pdf`,
        `${4 + folders} ${names.toHandOver}/${names.certificates}.pdf`, `${5 + folders} ${names.forNextTime}/${office}.zumala`,
        `${5 + folders} ${names.forNextTime}/${names.contacts}.vcf`, `${5 + folders} ${names.forNextTime}/${names.list}.xlsx`,
      ]) assert.ok(zip.names.includes(file), `${file} is missing. There are: ${zip.names.filter(name => !/^[34]/.test(name)).join(', ')}`)
      assert.equal(zip.names.length, 7 + 30 + folders * (30 * 7 + 2), 'more or fewer files than SPEC 13 names')
      const pdf = await zip.read(`2 ${names.forPrinter}/${names.cards}.pdf`), text = pdf.toString('latin1')
      assert.equal(pagesIn(pdf), 60)
      const boxes = /\/MediaBox\s*\[([^\]]+)\][^]*?\/TrimBox\s*\[([^\]]+)\]/.exec(text).slice(1).map(box => box.trim().split(/\s+/).map(n => +n * 25.4 / 72))
      const sides = ([x, y, x2, y2]) => [(x2 - x).toFixed(1), (y2 - y).toFixed(1)]
      assert.deepEqual(boxes.map(sides), [['60.0', '91.6'], ['54.0', '85.6']])
      assert.equal(pagesIn(await zip.read(`${4 + folders} ${names.toHandOver}/${names.certificates}.pdf`)), 2)
      if (process.platform === 'darwin') { // the first page as this computer shows it
        const png = join(folder, `card-${lang}.png`)
        execFileSync('/usr/bin/sips', ['-s', 'format', 'png', join(folder, `everything-${lang}/2 ${names.forPrinter}/${names.cards}.pdf`), '--out', png, '--resampleHeight', '1400'], { stdio: 'ignore' })
        await show(page, { tab: 'card' })
        const far = {}
        for (const person of ['p1', 'p3']) {
          await show(page, { person })
          far[person] = await apart(page, '.d-mat canvas', await readFile(png))
        }
        // Another program draws the PDF, with its own way to make a picture smaller. The card of somebody else is far away.
        assert.ok(far.p1 < 6 && far.p3 > 3 * far.p1, `the first page of the PDF is no picture of the first card: ${JSON.stringify(far)}`)
      }
      const real = data.length / 1e6, promised = parseFloat(size)
      console.log(`Everything in ${lang}: ${zip.names.length} files, ${real.toFixed(1)} MB (without folders the button had said ${promised}).`)
    }
  },

  /** An office that has forgotten its own name is told before sixty cards are printed. */
  async nameless({ open }) {
    const page = await open()
    await page.play(({ store }) => store.change({ sample: false, office: {} }))
    await page.play(({ desk }) => desk.handOut())
    await settled(page)
    assert.match(await said(page, '.d-sheet > footer'), new RegExp(HANDOUT.noName))
    await press(page, HANDOUT.addName, '.d-sheet')
    assert.deepEqual(await page.play(({ store: { view } }) => [view.slip, view.sheet ?? 'none']), ['look', 'none'])
    await page.play(({ store }) => store.change({ office: { officeAr: 'غيمة للمظلات' } }))
    await page.play(({ desk }) => desk.handOut())
    await settled(page)
    assert.doesNotMatch(await said(page, '.d-sheet > footer'), new RegExp(HANDOUT.noName))
    console.log('An office without a name is told so.')
  },

  /** Whoever comes back takes only what is new, and nothing is lost by a stop, a reload or another logo. */
  async second({ open }) {
    const page = await open({ visitor: 'an office' })
    const people = SAMPLE_PEOPLE.slice(0, 8).map(({ id, nameAr, nameEn, titleAr, titleEn, number, mobile, email }) => ({ id, nameAr, nameEn, titleAr, titleEn, number, mobile, email }))
    await page.play(({ store }, people) => store.change({ people, sample: false, office: { ...store.doc.office } }), people)
    const sheet = () => said(page, '.d-sheet')
    // Stop: no file, and nothing is remembered
    await page.play(({ desk }) => desk.handOut())
    await page.until(keyed('go'))
    await page.click(keyed('give-folders'))
    await page.play(({ store }) => { window.stopped = false; store.on('view', () => { if (store.view.sheet === 'making') { stopped = true; setTimeout(() => document.querySelector('[data-key=stop-all]').click()) } }) })
    await page.click(keyed('go'))
    await page.run(`new Promise(done => setTimeout(done, 200))`)
    if (!await page.run('stopped')) await page.play(({ store }) => store.show({ sheet: 'making' }))
    await page.until(`document.querySelector('.toast')`)
    assert.match(await page.run(`document.querySelector('.toast').innerText`), new RegExp(en.notes.stopped))
    assert.equal(await doc(page, 'given'), undefined)
    // At first only the greetings
    await page.run(`new Promise(done => setTimeout(done, 900))`) // the browser keeps the list half a second after the last change
    await page.reload()
    await page.until('window.zumala')
    const first = await unpack((await download(page, { ...ONLY, greetings: true })).data, 'first')
    assert.equal(first.names.length, 8)
    assert.deepEqual(Object.keys(await doc(page, 'given')), ['greeting'])
    // A new colleague
    await page.play(({ store }) => store.change({ people: [...store.doc.people, { id: 'p900', nameEn: 'Amal Al-Zajjaj', nameAr: 'أمل الزجاج', number: '0131' }] }))
    await page.play(({ store }) => store.show({ sheet: undefined }))
    await page.play(({ desk }) => desk.handOut())
    await settled(page)
    assert.match(await sheet(), /Only what is new since the last download/)
    assert.match(await sheet(), /For WhatsApp[^]*Amal Al-Zajjaj, new[^]*1 picture/)
    assert.match(await sheet(), /For the print shop[^]*New for everyone\.[^]*18 pages/)
    const second = await unpack((await download(page, { page: false })).data, 'second')
    assert.deepEqual(second.names.filter(name => /WhatsApp/.test(name)).map(name => name.split('/')[1]), ['0131 Amal Al-Zajjaj أمل الزجاج, Ramadan.png'])
    assert.equal(pagesIn(await second.read(second.names.find(name => name.endsWith('cards.pdf')))), 18)
    // The file for next time knows what went out with it
    const saved = openZip(new Uint8Array(await second.read(second.names.find(name => name.endsWith('.zumala')))))
    const inside = await Promise.all(saved.names.filter(name => name.endsWith('.json')).map(async name => JSON.parse(new TextDecoder().decode(await saved.read(name)))))
    assert.ok(JSON.stringify(inside).includes('"given"'), 'the saved file has forgotten what went out')
    // Reload: the same choice, and now nothing at all is new
    await page.run(`new Promise(done => setTimeout(done, 900))`)
    await page.reload()
    await page.until('window.zumala')
    await page.play(({ desk }) => desk.handOut())
    await settled(page)
    assert.equal((await sheet()).split(HANDOUT.newNone).length - 1, 2, 'cards and greetings are not new, folders wait for the signature')
    // Another occasion is new for everybody, a new number is no reason to print
    await page.play(({ store }) => store.change({
      people: store.doc.people.map(person => (person.id === 'p3' ? { ...person, mobile: '0522000967' } : person)),
      settings: { ...store.doc.settings, greeting: { ...store.doc.settings.greeting, day: 'fitr' } },
    }))
    await settled(page)
    assert.match(await sheet(), /For the print shop[^]*Nothing new here\.[^]*For WhatsApp[^]*Eid al-Fitr greetings[^]*New for everyone\.[^]*9 pictures/)
    const eid = await unpack((await download(page)).data, 'eid')
    assert.equal(eid.names.filter(name => name.endsWith('Eid al-Fitr.png')).length, 9)
    assert.ok(!eid.names.some(name => name.endsWith('cards.pdf')))
    // Whoever reloads the page while the files are made has not taken them, so the next time still offers them
    await page.play(({ store }) => store.change({ people: store.doc.people.map(person => (person.id === 'p4' ? { ...person, titleEn: 'Head of People' } : person)) }))
    await page.run(`new Promise(done => setTimeout(done, 900))`)
    const wentOut = () => doc(page, '[given.signature, given.card, given.greeting]'), before = await wentOut()
    await page.play(({ desk }) => desk.handOut())
    if (await page.run(`!!${keyed('again')}`)) await page.click(keyed('again'))
    await settled(page)
    await page.click(keyed('go'))
    await page.reload()
    assert.deepEqual(page.questions, ['beforeunload'], 'the browser asks first')
    await page.until('window.zumala')
    assert.deepEqual(await wentOut(), before)
    await page.play(({ desk }) => desk.handOut())
    await settled(page)
    assert.match(await sheet(), /For the print shop[^]*Reem Al-Sarhan, new job title/)
    // Another logo: everybody needs every piece again
    await page.play(({ store }) => store.show({ slip: 'look' }))
    await settled(page)
    await page.choose(keyed('logo'), logo('two-colours.svg'))
    await page.until(`zumala.store.doc.settings.colour === '#0f5c5a'`)
    await page.play(({ desk }) => desk.handOut())
    await settled(page)
    assert.equal((await sheet()).split(HANDOUT.newAll).length - 1, 2)
    await page.click(keyed('d-which-all'))
    await settled(page)
    assert.match(await sheet(), /18 pages/)
    console.log('The second download: only what is new, also after Stop, a reload, another occasion and another logo.')
  },

  /** The smaller things that SPEC 4.1 promises: each of them is there, does something, and says the truth. */
  async promises({ open }) {
    const page = await open(), painted = find => page.run(`document.querySelector('${find}').toDataURL()`)
    // The woven name belongs to the person
    const band = await painted('.d-band canvas')
    assert.match(await said(page, '.d-woven'), new RegExp(`${en.ribbon.h('Huda')}.*inspired by Sadu weaving`))
    await page.click(keyed('next'))
    await settled(page)
    assert.notEqual(await painted('.d-band canvas'), band, 'two people have one band')
    await page.click(keyed('previous'))
    // The signature in the dark, and how long it is
    await press(page, en.tabs.signature)
    const inks = find => page.run(`[...document.querySelector('${find} iframe').contentDocument.querySelectorAll('td')].map(e => getComputedStyle(e).color).join()`)
    assert.notEqual(await inks('.d-night'), await inks('.d-text + .d-sign'), 'the dark signature has the colours of the light one')
    await page.run(`window.copied = [], window.addEventListener('copy', event => copied.push(event.clipboardData.getData('text/html'), event.clipboardData.getData('text/plain')))`)
    await page.click(keyed('copy'))
    await page.until('copied.length')
    assert.ok((await said(page, '.d-slip')).includes(en.slips.signature.length(await page.run('copied[0].length'))), 'the slip counts something else than what is copied')
    // One card as a file for each side, and with a card printer no edge that is cut away
    await press(page, en.tabs.card)
    let file = page.file()
    await page.click(keyed('save'))
    const card = await file, sides = openZip(new Uint8Array(card.data))
    assert.deepEqual([card.name, sides.names.length], ['Huda Al-Warraq.zip', 2])
    const wide = () => page.run(`document.querySelector('.d-mat canvas').offsetWidth / parseFloat(getComputedStyle(document.querySelector('.d-mat')).getPropertyValue('--mm'))`)
    assert.ok(await wide() > 59)
    await page.click(keyed('printer-true'))
    await settled(page)
    assert.ok(Math.abs(await wide() - 54) < 0.6, 'the card printer would get the edge as well')
    // A part that was made much too large touches the next one, and the slip says for how many people
    assert.equal(await page.run(`document.querySelectorAll('.d-remark').length`), 0)
    await page.play(({ store, files }) => {
      const design = store.designs().find(({ part }) => part === 'front')
      store.change({ settings: files['src/lib/index.ts'].changeParts(store.doc.settings, design, 'titleAr', { scale: 2.6, dy: -4 }) })
    })
    await page.until(`document.querySelector('.d-remark')`)
    await page.play(({ store }) => store.undo())
    // The logo already says the name, so the signature does not say it again
    await page.play(({ store }) => store.show({ slip: 'look' }))
    await settled(page)
    const names = () => page.run(`document.querySelector('.d-letter iframe').contentDocument.body.innerText.includes('Ghaima Shades')`)
    const cards = () => painted('.d-three [data-side=front], .d-three canvas')
    const before = [await names(), await cards()]
    await page.click(keyed('name-in-logo'))
    await settled(page)
    assert.notDeepEqual([await names(), await cards()], before, 'the tick changes nothing')
    // One certificate as a PDF
    await press(page, en.tabs.certificate)
    file = page.file()
    await page.click(keyed('save'))
    const { name, data } = await file
    assert.match(name, /^Huda Al-Warraq, .+\.pdf$/)
    assert.equal(Buffer.from(data.slice(0, 5)).toString(), '%PDF-')
    // After the download: the message for the office, word for word, and the occasions for the calendar
    await page.play(({ desk }) => desk.handOut())
    for (const entry of ['cards', 'greetings', 'project']) await page.click(keyed(`give-${entry}`))
    file = page.file(60)
    await page.click(keyed('go'))
    await file
    await page.until(keyed('copy-all'), 30)
    await page.run('copied.length = 0')
    await page.click(keyed('copy-all'))
    assert.equal(await page.run('copied[1]'), await page.run(`document.querySelector('.d-message').textContent`))
    assert.match(await page.run('copied[1]'), /signature/)
    file = page.file()
    await page.click(keyed('calendar'))
    assert.match((await file).name, /\.ics$/)
    console.log('Band, dark signature, one card, one certificate, remarks, the message and the calendar.')
  },

  /** All at once, the keyboard, and what is there when there is nobody. */
  async together({ open }) {
    const page = await open()
    await press(page, en.tabs.card)
    await press(page, en.together(30))
    await page.until(`document.querySelectorAll('.d-small canvas').length >= 12`)
    const painted = await page.run(`document.querySelectorAll('.d-small canvas').length`)
    assert.ok(painted < 30, `${painted} cards are painted, also those that nobody sees`)
    await page.run(`document.querySelector('.d-stage').scrollTop = 1e6`)
    await page.until(`document.querySelectorAll('.d-small canvas').length === 30`)
    assert.match(await page.run(`document.querySelector('[data-key=cell-p7]').getAttribute('aria-label')`), /Rowena Dizon, No photo/)
    await page.click(keyed('cell-p7'))
    await settled(page)
    assert.deepEqual(await page.run('[zumala.store.view.person, zumala.store.view.together]'), ['p7', false])
    // A picture that is a point narrower than its place leaves a pale line beside a dark greeting
    for (const [w, h] of [[390, 844], [820, 1180], [1440, 900]]) {
      const other = await open({ w, h, mobile: w < 1280 })
      await show(other, { place: 'results', tab: 'greeting', together: true })
      await other.until(`document.querySelector('.d-small canvas')`)
      const [place, picture] = await other.run(`(e => [e.parentElement, e].map(one => one.getBoundingClientRect().width))(document.querySelector('.d-small canvas'))`)
      assert.ok(Math.abs(place - picture) < 0.1, `${w} px: the picture is ${picture} px wide, and its place ${place}`)
      await other.close()
    }
    // the tabs are one stop, and the arrows turn around in Arabic
    for (const [lang, key] of [['en', 'ArrowRight'], ['ar', 'ArrowLeft']]) {
      await show(page, { lang, tab: 'all' })
      await page.run(`${keyed('tab-all')}.focus()`)
      await page.key(key)
      await settled(page)
      assert.deepEqual(await page.run('[zumala.store.view.tab, document.activeElement.dataset.key]'), ['signature', 'tab-signature'])
    }
    await show(page, { lang: 'en' })
    // the sheet takes the focus and gives it back
    await page.run(`${keyed('download')}.focus()`)
    await page.key('Enter')
    await page.until(`document.activeElement.matches('.d-sheet h2')`)
    await page.key('Escape')
    await settled(page)
    assert.equal(await page.run('document.activeElement.dataset.key'), 'download')
    await page.play(({ store }) => store.change({ people: [], sample: false }))
    await settled(page)
    assert.match(await page.run(`document.querySelector('.desk').innerText`), new RegExp(en.empty.desk))
    console.log('All at once, the keyboard and the empty desk.')
  },

  /** Every state in both languages, for the eye. */
  async pictures({ open }) {
    const STATES = {
      '01-all': {}, '02-look': { slip: 'look' }, '03-signature': { tab: 'signature' }, '05-card': { tab: 'card' },
      '06-cards': { tab: 'card', together: true }, '07-part': { tab: 'card', part: { page: 'front', id: 'nameAr' } }, '09-greeting': { tab: 'greeting' },
      '10-greetings': { tab: 'greeting', together: true }, '46-certificate': { tab: 'certificate' }, '21-hand-out': { sheet: 'handout' },
    }
    /** What came with 1.1, each in the slip where it is chosen. */
    const NEW = [
      ['card-wide-with-contact', { tab: 'card' }, { card: { format: 'wide', code: 'contact' } }], ['card-with-website', { tab: 'card' }, { card: { code: 'web' } }],
      ['card-upright-axis', { tab: 'card' }, { card: { look: 'axis', format: 'upright' } }],
      ...['awning', 'lines', 'band', 'quiet'].map(look => [`look-${look}`, { slip: 'look' }, { card: { look }, signature: { look } }]),
      ['greeting-chat', { tab: 'greeting' }, { greeting: { shape: 'chat' } }], ['greeting-kufi', { tab: 'greeting' }, { greeting: { letters: 'kufi' } }],
      ['certificate-awning', { tab: 'certificate' }, { certificate: { look: 'awning', letters: 'kufi' } }],
      ['hand-out-chat', { sheet: 'handout' }, { card: { format: 'wide', code: 'contact' }, greeting: { shape: 'chat' } }],
    ]
    const choose = (page, chosen) => page.play(async ({ store, files }, chosen) => {
      await files['src/lib/browser.ts'].loadFonts('kufi')
      const { settings } = store.doc
      store.change({ settings: { ...settings, ...Object.fromEntries(Object.entries(chosen).map(([kind, next]) => [kind, { ...settings[kind], ...next }])) } })
    }, chosen)
    const toEnd = async page => { await page.run(`{ const slip = document.querySelector('.d-slip, .d-sheet'); slip.scrollTop = 1e6; scrollTo(0, 1e6) }`); await settled(page) }
    for (const lang of ['en', 'ar']) {
      const page = await open({ lang })
      const shoot = async (page, name, view) => {
        await page.play(({ store }) => store.show({ tab: 'all' }))
        await show(page, view)
        await page.run('new Promise(done => setTimeout(done, 700))')
        await page.shot(`desk-${name}-${lang}`)
      }
      for (const [name, view] of Object.entries(STATES)) await shoot(page, name, view)
      for (const [name, view, chosen] of NEW) {
        await choose(page, chosen)
        await shoot(page, name, view)
        await toEnd(page)
        await page.shot(`desk-${name}-end-${lang}`)
        await page.play(({ store }) => store.undo())
      }
      for (const look of ['picture', 'scene', 'words']) {
        await page.play(({ store }, look) => store.change({ settings: { ...store.doc.settings, greeting: { ...store.doc.settings.greeting, look } } }), look)
        await shoot(page, `09-greeting-${look}`, { tab: 'greeting' })
      }
      await page.play(({ store }) => store.undo())
      const slow = await open({ lang })
      await slow.play(({ desk, store }) => { desk.handOut(); store.on('view', () => {}) })
      await slow.until(keyed('go'))
      await slow.click(keyed('give-folders'))
      await slow.click(keyed('go'))
      await slow.until(`zumala.store.view.sheet === 'making'`)
      await slow.run('new Promise(done => setTimeout(done, 500))')
      await slow.shot(`desk-22-making-${lang}`)
      await slow.until(`zumala.store.view.sheet === 'ready'`, 60)
      await settled(slow)
      await slow.shot(`desk-23-ready-${lang}`)
      await slow.play(({ store }) => store.change({
        people: [...store.doc.people.map(person => (person.id === 'p8' ? { ...person, titleEn: 'Head of Sales', titleAr: 'رئيس المبيعات' } : person)), { id: 'p900', nameEn: 'Amal Al-Zajjaj', nameAr: 'أمل الزجاج', titleEn: 'Sales Coordinator', titleAr: 'منسقة مبيعات', number: '0131' }],
      }))
      await shoot(slow, '44-second-download', { sheet: 'handout' })
      const phone = await open({ lang, w: 390, h: 844, mobile: true, scale: 2 })
      for (const [name, view] of Object.entries({
        list: { place: 'list' }, all: { place: 'results' }, greeting: { tab: 'greeting' }, look: { slip: 'look' }, part: STATES['07-part'], cards: STATES['06-cards'],
        signature: { tab: 'signature' }, 'hand-out': { sheet: 'handout' },
      })) await shoot(phone, `30-phone-${name}`, view)
      for (const [name, view, chosen] of NEW) {
        await choose(phone, chosen)
        await shoot(phone, `phone-${name}`, view)
        await phone.run(`document.querySelector('.d-slip, .d-sheet').scrollIntoView()`)
        await phone.shot(`desk-phone-${name}-slip-${lang}`)
        await toEnd(phone)
        await phone.shot(`desk-phone-${name}-end-${lang}`)
        await phone.play(({ store }) => store.undo())
      }
      const small = await open({ lang, w: 320, h: 568, mobile: true, scale: 2 }), tablet = await open({ lang, w: 820, h: 1180, scale: 1 })
      const low = await open({ lang, w: 1280, h: 720, scale: 1.5 })
      for (const [name, view] of Object.entries({ all: { place: 'results' }, greeting: { tab: 'greeting' }, card: { tab: 'card' }, look: { slip: 'look' }, 'hand-out': { sheet: 'handout' } })) {
        await shoot(small, `320-${name}`, view)
        await shoot(tablet, `820-${name}`, view)
        await shoot(low, `1280-${name}`, view)
      }
    }
    console.log('The pictures lie in dist-shots/desk-….png.')
  },
}

const asked = process.argv.slice(2), chapters = Object.entries(CHAPTERS).filter(([name]) => !asked.length || asked.includes(name))
assert.ok(chapters.length, `There are: ${Object.keys(CHAPTERS).join(', ')}`)
try {
  await onStage(async stage => { for (const [, chapter] of chapters) await chapter(stage) })
} finally {
  if (existsSync(folder)) await rm(folder, { recursive: true })
}
