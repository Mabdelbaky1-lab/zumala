// The paper and the list, with real clicks and real keys: mistakes are fixed, people are changed, added, found and removed, lists and
// photos come in, and the small windows open. In both languages where words or sides matter.
//   node test/browser/frame.mjs
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { TEXTS } from '../../src/app/texts.ts'
import { hiddenRows, INCLUDE_HIDDEN, mendedIn, writeXlsx } from '../../src/lib/index.ts'
import { CHAT, OFFICES } from '../app/frame/offices.ts'
import { putFile } from './open.mjs'
import { onStage } from './stage.mjs'

const file = name => fileURLToPath(new URL(`../files/${name}`, import.meta.url))
const FIELD = `document.querySelector('.f-file')`
const at = key => `document.querySelector('[data-key="${key}"]')`
/** What has the focus: its key, or the words of a heading. */
const FOCUS = `(e => e.dataset.key ?? (e.innerText || e.tagName))(document.activeElement)`
/** "6 to fix". The store looks through the list a moment after a change. */
const headSays = (page, words) =>
  page.until(`document.querySelector('.f-fix, .f-good').innerText.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(words)}`, 3)
const people = page => page.play(({ store }) => store.doc.people)
const text = (page, find) => page.run(`document.querySelector(${JSON.stringify(find)})?.innerText.replace(/\\s+/g, ' ').trim()`)
/** Puts text on the page as if it was pasted, without the clipboard of this computer. */
const paste = (page, text) => page.run(`(target => {
  const data = new DataTransfer()
  data.setData('text/plain', ${JSON.stringify(text)})
  target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
})(document.activeElement)`)
async function openFile(page, ...names) {
  await page.click(at('open'))
  await page.choose(FIELD, ...names.map(name => (name.startsWith('/') ? name : file(name))))
}
const COLUMNS = `document.querySelector('.f-table')`

await onStage(async ({ open }) => {
  // ---- the six mistakes of the sample, with the keyboard alone, in both languages
  for (const lang of ['en', 'ar']) {
    const t = TEXTS[lang], page = await open({ lang })
    await headSays(page, t.toFix(6))
    await page.run(`${at('to-fix')}.focus()`)
    await page.key('Enter')
    assert.equal(await text(page, '.f-chosen .f-no'), '0107')
    assert.equal(await page.run(FOCUS), 'fix-save', 'the first one needs a photo, so the button for it has the focus')
    await page.key('Tab')
    await page.key('Enter') // "Make the card without a photo"
    await headSays(page, t.toFix(5))
    assert.deepEqual([await text(page, '.f-chosen .f-no'), await page.run(FOCUS)], ['0109', 'f-fix-0'])
    await page.tell('Input.insertText', { text: 'شفيق موندال' })
    await page.key('Tab')
    await page.tell('Input.insertText', { text: 'قصّاص أقمشة' })
    await page.key('Enter')
    assert.equal(await text(page, '.toast'), `${t.notes.fixed} ${t.undo}`)
    await headSays(page, t.toFix(4))
    assert.equal(await text(page, '.f-chosen .f-no'), '0112')

    // One digit more, and the box counts while somebody types
    await page.key('7')
    assert.equal(await text(page, '#f-fix-0-count'), t.box.count(9, 9))
    await page.key('Backspace')
    assert.equal(await text(page, '#f-fix-0-count'), t.box.count(8, 9))
    await page.key('Backspace')
    await page.key('Enter')
    assert.equal(await text(page, '.f-chosen .f-no'), '0112', 'a number that is still wrong stays open')
    await headSays(page, t.toFix(4))
    await page.type('678')
    assert.equal(await page.run(`document.querySelector('#f-fix-0').ariaInvalid`), 'false', 'nothing is red while somebody types')
    await page.key('Backspace')
    await page.key('Enter')
    await headSays(page, t.toFix(3))
    assert.equal(await text(page, '.f-chosen .f-no'), '0118')

    // The same number twice: both people are there, and the second one is right
    assert.equal(await page.run(`document.querySelectorAll('.f-fields input').length`), 2)
    await page.key('Tab')
    await page.run(`document.activeElement.select()`)
    await page.type('0119')
    await page.key('Enter')
    await headSays(page, t.toFix(2))
    assert.equal(await text(page, '.f-chosen .f-name b'), lang === 'ar' ? 'راميش ثابا' : 'Ramesh Thapa')
    await page.click(at('fix-keep')) // "Print it like this"
    await headSays(page, t.toFix(1))
    assert.equal(await page.run(`${at('fix-save')}.innerText`), t.save, 'after the last one nothing follows')
    await page.key('Enter') // the short name that stands there
    await headSays(page, t.allGood)
    assert.equal(await page.run(`document.activeElement.dataset.key`), 'row-p29')
    const last = (await people(page)).find(({ id }) => id === 'p29')
    assert.equal(last.short.nameEn, 'Eng. Abdulrahman Al-Sharabati')

    // One step back, from anywhere outside a field
    await page.key('z', { ctrl: true })
    await headSays(page, t.toFix(1))
    await page.key('z', { ctrl: true, shift: true })
    await headSays(page, t.allGood)
    await page.close()
  }

  // ---- the list with the keyboard: one stop, arrows, Enter, F2, Escape
  {
    const page = await open(), t = TEXTS.en
    await page.run(`${at('row-p2')}.focus()`)
    await page.key('ArrowDown')
    await page.key('ArrowDown')
    assert.deepEqual([await page.run(FOCUS), await page.play(({ store }) => store.view.person)], ['row-p4', 'p4'])
    await page.key('End')
    assert.equal(await page.run(FOCUS), 'row-p30')
    await page.key('Tab')
    assert.equal(await page.run(FOCUS), 'add-row', 'the list is one stop')
    await page.key('Tab', { shift: true })
    await page.key('Home')
    await page.key('Enter')
    assert.equal(await page.run(FOCUS), 'form-nameEn', 'nothing is wrong with this one, so Enter opens the form')
    await page.key('Escape')
    assert.equal(await page.run(FOCUS), 'row-p1')

    // ---- details: what is typed is only in the list when it is saved
    await page.key('ArrowDown')
    await page.key('F2')
    await page.type(' X')
    await page.key('Escape')
    assert.equal((await people(page))[1].nameEn, 'Huda Al-Warraq')
    await page.key('F2')
    await page.run(`${at('form-titleEn')}.select()`)
    await page.run(`${at('form-titleEn')}.focus()`)
    await page.type('Director')
    await page.click(`document.querySelector('.f-only input[value=ar]')`)
    await page.click(page.control(t.person.smaller))
    await page.click(at('form-save'))
    const huda = (await people(page))[1]
    assert.deepEqual([huda.titleEn, huda.version, huda.smaller, huda.photo], ['Director', 'ar', true, (await people(page))[1].photo])
    assert.equal(await page.run(FOCUS), 'row-p2')

    // What somebody has typed is not lost when another row is pressed
    await page.key('F2')
    await page.type('i')
    await page.click(at('row-p5'))
    assert.equal((await people(page))[1].nameEn, 'Huda Al-Warraqi')
    assert.equal(await text(page, '.toast'), `${t.notes.saved} ${t.undo}`)
    await page.click(page.control(t.undo))
    assert.equal((await people(page))[1].nameEn, 'Huda Al-Warraq')

    // ---- somebody new, removed again, and back
    await page.click(at('add'))
    assert.equal(await page.run(`${at('form-number')}.value`), '', 'the next number is only proposed for a real list, see two.mjs')
    await page.click(at('form-save'))
    assert.equal(await page.run(`!document.querySelector('#f-name-first').hidden && ${FOCUS}`), 'form-nameEn')
    await page.type('Amal Al-Zajjaj')
    for (const [field, words] of [['number', '0131'], ['email', 'amal@example.com']]) {
      await page.run(`${at(`form-${field}`)}.focus()`)
      await page.type(words)
    }
    await page.click(at('form-save'))
    const amal = (await people(page)).at(-1)
    assert.deepEqual([amal.nameEn, amal.number, amal.email], ['Amal Al-Zajjaj', '0131', 'amal@example.com'])
    assert.equal(await text(page, '.toast'), `${t.notes.added('Amal Al-Zajjaj')} ${t.notes.only}`)
    await page.shot('frame-25-en')
    await page.click(at(`row-${amal.id}`))
    await page.run(`${at(`row-${amal.id}`)}.focus()`)
    await page.key('F2')
    await new Promise(done => setTimeout(done, 1000)) // what happens in one place within a second is one step
    await page.click(at('form-remove'))
    assert.equal((await people(page)).length, 30)
    await page.click(page.control(t.undo))
    assert.equal((await people(page)).length, 31)

    // ---- finding: every form of a letter, and nobody
    await page.click(at('find'))
    await page.type('fabric')
    assert.deepEqual([await text(page, '.f-count'), await page.run(`document.querySelectorAll('.f-row').length`)], [t.search.found(1), 1])
    assert.deepEqual(
      await page.run(`[document.querySelectorAll('.f-row .marker').length, document.querySelector('.f-row').tabIndex]`),
      [0, 0],
      'the results show somebody else, so nobody here is marked, but the Tab key stops at the first one',
    )
    await page.run(`${at('search')}.select()`)
    await page.tell('Input.insertText', { text: 'امل' })
    await page.run(`${at('search')}.select()`)
    await page.type('nobody')
    assert.equal(await text(page, '.f-rows .f-note'), `${t.search.none('nobody')} ${t.search.add}`)
    await page.click(at('search-add'))
    assert.equal(await page.run(`${at('form-nameEn')}.value`), 'nobody')
    await page.key('Escape')
    await page.click(at('find'))
    await page.key('Escape')
    assert.equal(await page.run(FOCUS), 'find')
    await page.close()
  }

  // ---- lists come in
  {
    const page = await open(), t = TEXTS.en
    const row = rows => rows.map(cells => cells.join('\t')).join('\n')

    // The messy list in all three ways: 64 people, 4 rows left out, and nothing private
    for (const name of ['messy-64.xlsx', 'messy-64.csv', 'messy-64.txt']) {
      if (name.endsWith('.txt')) await paste(page, readFileSync(file(name), 'utf8'))
      else await openFile(page, name)
      await page.until(COLUMNS)
      assert.match(await text(page, '.f-intro p'), /^64 people and 14 columns/, name)
      assert.equal(await text(page, '.f-told p'), `${t.columns.left(4)} ${t.columns.show}`, name)
      const cells = await page.run(`document.querySelector('.f-table').innerText`)
      assert.ok(cells.includes('••••') && !/10000002\d\d/.test(cells), `${name}: the numbers of the state are not even on the screen`)
      await page.click(at('column-left'))
      assert.equal(await page.run(`document.querySelectorAll('.f-told li').length`), 4)
      await page.play(({ store }) => store.show({ paper: 'list' }))
    }

    // The first own list: the logo comes next, and the message says what was tidied
    await openFile(page, 'messy-64.xlsx')
    await page.until(COLUMNS)
    await page.click(at('column-use'))
    assert.deepEqual(
      await page.play(({ store: { doc, view } }) => [doc.people.length, doc.sample, view.slip, view.paper]),
      [64, false, 'look', 'list'],
    )
    assert.match(await text(page, '.toast'), /^Your list is in\. \d+ phone numbers were tidied\.$/)
    assert.doesNotMatch(JSON.stringify(await people(page)), /10000002\d\d/)

    // A new list over it keeps what was chosen for each person, and one step leads back
    await page.play(({ store }) => {
      store.show({ tab: 'all', place: 'list' })
      store.change({ people: store.doc.people.map((person, i) => (i === 1 ? { ...person, version: 'ar' } : person)) })
    })
    const [, hind] = await people(page)
    await paste(page, row([
      ['Name', 'Staff number', 'Mobile'], [hind.nameEn, hind.number, '0522000901'], ['Lina Al-Sayegh', '900', '0522000902'],
    ]))
    await page.until(COLUMNS)
    await page.click(at('column-use'))
    const [again] = await people(page)
    assert.deepEqual([again.id, again.version, again.mobile], [hind.id, 'ar', '0522000901'])
    assert.equal(await text(page, '.toast'), `${t.notes.replaced(2)} ${t.undo}`)
    await page.click(page.control(t.undo))
    assert.equal((await people(page)).length, 64)
    await page.close()
  }
  {
    const page = await open(), t = TEXTS.en
    // A filter in Excel hides seven people. One click takes them in, and what was chosen above the columns stays.
    await openFile(page, 'filtered.xlsx')
    await page.until(COLUMNS)
    assert.equal(await text(page, '.f-told p'), `${hiddenRows(7).en} ${INCLUDE_HIDDEN.en}`)
    const labels = await page.run(`[...document.querySelectorAll('.f-kind')].map(e => e.innerText.trim())`)
    const title = labels.indexOf(t.columns.kinds.titleEn)
    assert.ok(title >= 0)
    await page.run(`${at(`kind-${title}`)}.focus()`)
    await page.key('Enter')
    assert.equal(await page.run(FOCUS), 'as-title')
    await page.key('ArrowDown')
    await page.key('Enter')
    assert.equal(await page.run(`${at(`kind-${title}`)}.innerText.trim()`), t.columns.kinds.deptEn)
    assert.equal(await page.run(FOCUS), `kind-${title}`)
    await page.click(at('column-hidden'))
    await page.until(`document.querySelector('.f-intro p').innerText.startsWith('30 people')`)
    assert.equal(await page.run(`${at(`kind-${title}`)}.innerText.trim()`), t.columns.kinds.deptEn)

    // Three sheets, and the page asks which one
    await page.play(({ store }) => store.show({ paper: 'list' }))
    await openFile(page, 'three-branches.xlsx')
    await page.until(at('column-sheet'))
    assert.match(await text(page, '.f-intro p'), /^14 people/)
    await page.run(`(e => { e.value = '1'; e.dispatchEvent(new Event('change')) })(${at('column-sheet')})`)
    await page.until(`document.querySelector('.f-intro p').innerText.startsWith('9 people')`)

    // Without its tick the row of the headings is one of the people
    await page.click(at('column-heading'))
    assert.match(await text(page, '.f-intro p'), /^10 people/)

    // Letters that another program had garbled are right, and the page says so
    await page.play(({ store }) => store.show({ paper: 'list' }))
    await paste(page, readFileSync(file('garbled.txt'), 'utf8'))
    await page.until(COLUMNS)
    assert.ok((await text(page, '.f-told')).includes(mendedIn(24).en))

    // Two readings of an old file. A person picks the right one.
    await page.play(({ store }) => store.show({ paper: 'list' }))
    await openFile(page, 'which-reading.csv')
    await page.until(`document.querySelector('.f-ways')`)
    const ways = await page.run(`[...document.querySelectorAll('.f-lines')].map(e => e.innerText.includes('هدى الوراق'))`)
    assert.equal(ways.filter(Boolean).length, 1)
    await page.click(at(`way-${ways.indexOf(true)}`))
    await page.click(at('way-go'))
    await page.until(COLUMNS)
    assert.match(await page.run(`document.querySelector('.f-table').innerText`), /هدى الوراق/)

    // Windows-1256 needs no question
    await page.play(({ store }) => store.show({ paper: 'list' }))
    await openFile(page, 'windows-1256.csv')
    await page.until(COLUMNS)
    assert.match(await text(page, '.f-intro p'), /^12 people/)

    // Files that cannot be read leave the list as it was
    await page.play(({ store }) => store.show({ paper: 'list' }))
    for (const name of ['before-2007.xls', 'with-password.xlsx']) {
      await openFile(page, name)
      await page.until(`document.querySelector('.f-trouble')?.innerText.includes(${JSON.stringify(name)})`)
      assert.equal(await page.run(`document.activeElement.innerText`), t.unreadable.h)
      assert.equal((await people(page)).length, 30)
      await page.key('Escape')
      assert.equal(await page.run(`Boolean(document.querySelector('.f-trouble'))`), false)
    }
    await paste(page, '123\n456')
    await page.until(`document.querySelector('.f-trouble')`)
    assert.equal(await text(page, '.f-trouble h1'), t.unreadable.pasted)
    await page.close()
  }

  // ---- the message about one mistake never lies on the box of the next one
  for (const [w, h, mobile] of [[1440, 900, false], [1366, 650, false], [820, 1100, false], [390, 844, true]]) {
    const page = await open({ lang: 'ar', w, h, mobile })
    await openFile(page, 'messy-64.xlsx')
    await page.until(COLUMNS)
    await page.click(at('column-use'))
    await page.play(({ store }) => store.show({ tab: 'all', place: 'list' }))
    await page.click(at('to-fix'))
    for (let i = 0; i < 4; i++) {
      await page.click(`document.querySelector('.f-box [data-key=fix-keep]')`)
      await page.run('new Promise(done => setTimeout(done, 300))')
      const [message, box] = await page.run(`['.toast', '.f-box .actions'].map(find => {
        const { top, bottom } = document.querySelector(find).getBoundingClientRect()
        return [top, bottom]
      })`)
      assert.ok(box[1] <= h, `${w} px, box ${i}: its buttons end at ${box[1]}, below the window`)
      assert.ok(message[0] >= box[1] || message[1] <= box[0], `${w} px, box ${i}: the message at ${message} covers the buttons at ${box}`)
    }
    await page.close()
  }

  // ---- one mistake in the whole list: one thing to fix, and the way to the right list
  {
    const page = await open(), t = TEXTS.en
    await openFile(page, 'mobiles-cut.csv')
    await page.until(COLUMNS)
    await page.click(at('column-use'))
    await page.play(({ store }) => store.show({ tab: 'all', place: 'list' }))
    await headSays(page, t.toFix(1))
    await page.click(at('to-fix'))
    assert.equal(await page.run(FOCUS), 'line-phone.damaged-again')
    await page.shot('frame-31-en')
    await page.key('Enter')
    assert.equal(await page.run(FOCUS), 'catch')
    await paste(page, readFileSync(file('mobiles-whole.csv'), 'utf8'))
    await page.until(COLUMNS)
    await page.click(at('column-use'))
    await page.until(`document.querySelector('.f-good') && !document.querySelector('.f-whole')`, 3)
    await page.close()
  }

  // ---- lists as real offices have them: see test/app/frame/offices.ts
  for (const lang of ['en', 'ar']) {
    const t = TEXTS[lang], page = await open({ lang })
    for (const [name, rows] of Object.entries(OFFICES)) {
      await openFile(page, fileURLToPath(await putFile(`${name}.xlsx`, await writeXlsx(rows))))
      await page.until(COLUMNS)
      await page.shot(`frame-office-${name}-${lang}`)
      if (name === 'workshop') {
        assert.ok((await text(page, '.f-told')).includes(t.columns.double(1)))
        await page.click(at('column-apart'))
        assert.equal(await page.run(`Boolean(document.querySelector('.f-told'))`), false)
        assert.ok((await text(page, '.f-intro p')).startsWith(t.people(5)))
      }
      await page.play(({ store }) => store.show({ paper: 'list' }))
    }
    await paste(page, CHAT)
    await page.until(COLUMNS)
    const asked = await page.run(`[...document.querySelectorAll('.f-sure')].map(e => e.innerText)`)
    assert.deepEqual(asked, [t.columns.sure, t.columns.sure])
    await page.shot(`frame-office-chat-${lang}`)
    await page.close()
  }

  // ---- photos: most find their person, the page asks for the others
  {
    const page = await open(), t = TEXTS.en
    await page.play(({ store }) => store.change({ people: store.doc.people.map(({ photo, ...person }) => person) }))
    await page.play(({ frame }) => frame.bring('photos'))
    await page.click(at('photos-choose'))
    await page.choose(FIELD, ...readdirSync(file('photos')).map(name => file(`photos/${name}`)))
    await page.until(`document.querySelectorAll('.f-asked').length === 2`)
    assert.equal(await text(page, '#f-photo-count'), t.photos.matched(28, 30))
    const offered = `[...document.activeElement.options].slice(1, 3).map(e => e.innerText)`
    assert.deepEqual(await page.run(offered), ['Rowena Dizon, 0107', 'Tomas Reyes, 0128'], 'whoever has no photo comes first')
    await page.run(`(e => {
      e.value = e.options[1].value
      e.dispatchEvent(new Event('change', { bubbles: true }))
    })(document.activeElement)`)
    assert.equal(await page.run(`document.querySelectorAll('.f-asked').length`), 1)
    const [next] = await page.run(offered)
    assert.equal(next, 'Tomas Reyes, 0128', 'the next question is ready, without Rowena')
    await page.play(({ store }) => store.undo())
    assert.equal((await people(page))[6].photo, undefined)
    await page.click(at('photos-done'))

    // One photo for the box that asks for it: chosen, or dropped anywhere
    await page.play(({ frame }) => frame.nextProblem())
    await page.click(at('fix-save'))
    await page.choose(FIELD, file('rowena.jpg'))
    await page.until(`zumala.store.doc.people[6].photo`)
    assert.equal(await text(page, '.toast'), `${t.notes.fixed} ${t.undo}`)
    await page.play(({ store }) => store.undo())
    await page.until(`zumala.store.problems().some(({ person }) => person === 'p7')`)
    await page.click(at('row-p7'))
    await page.drop(`document.querySelector('#desk')`, file('rowena.jpg'))
    await page.until(`zumala.store.doc.people[6].photo`)
    assert.equal(await page.play(({ store }) => store.view.paper), 'list')

    // Without such a box a photo goes to its person by its name, and a list is a list wherever it falls
    await page.key('Escape')
    await page.drop(`document.querySelector('#paper')`, file('photos/0102.jpg'), file('photos/0103.jpg'))
    await page.until(`document.querySelector('#f-photo-count')?.innerText === ${JSON.stringify(t.photos.matched(2, 2))}`)
    await page.drop(`document.querySelector('#desk')`, file('messy-64.xlsx'))
    await page.until(COLUMNS)
    await page.close()
  }

  // ---- how many are chosen stands in one line above the narrow list, so no row moves with the first tick
  for (const lang of ['ar', 'en']) {
    const page = await open({ lang, w: 1366, h: 650 })
    await page.play(({ store }) => store.show({ tab: 'certificate' }))
    for (const n of [0, 1, 2, 12, 30]) {
      await page.play(({ store }, n) => {
        const { settings, people } = store.doc, certificate = { ...settings.certificate, people: people.slice(0, n).map(({ id }) => id) }
        store.change({ settings: { ...settings, certificate } })
      }, n)
      assert.deepEqual(await page.run(`(head => [head.offsetHeight, head.scrollWidth <= head.clientWidth,
        head.children[0].scrollWidth <= head.children[0].clientWidth])(document.querySelector('.f-ticks'))`), [46, true, true], `${lang}, ${n}`)
    }
    await page.close()
  }

  // ---- certificates: ticks with the space bar, everyone, nobody
  {
    const page = await open(), t = TEXTS.en
    await page.play(({ store }) => store.show({ tab: 'certificate' }))
    assert.equal(await text(page, '.f-head h2'), t.slips.certificate.brief(0))
    await page.run(`${at('row-p2')}.focus()`)
    await page.key(' ')
    await page.key('ArrowDown')
    await page.key(' ')
    assert.equal(await text(page, '.f-head h2'), t.slips.certificate.brief(2))
    assert.match(await page.run(`${at('row-p3')}.ariaLabel`), new RegExp(`${t.slips.certificate.yes}$`))
    const apart = await page.run(`(([all, nobody]) => nobody.left - all.right)([${at('tick-all')}, ${at('tick-none')}].map(one => one.getBoundingClientRect()))`)
    assert.ok(apart >= 12, `“Everyone” and “Nobody” are two links, and not one: ${apart} px`)
    await page.click(at('tick-all'))
    assert.equal(await text(page, '.f-head h2'), t.slips.certificate.brief(30))
    await page.click(at('tick-none'))
    assert.equal(await text(page, '.f-head h2'), t.slips.certificate.brief(0))
    assert.equal(await page.run(`document.querySelectorAll('.f-rows .ring').length`), 0)
    await page.close()
  }

  // ---- the menu, the small windows, the saved file, and removing everything
  {
    const page = await open({ visitor: 'Noura' }), t = TEXTS.en
    await paste(page, 'Name\tMobile\nHuda Al-Warraq\t0522000101\nMajed Al-Khayyat\t0522000102')
    await page.until(COLUMNS)
    await page.click(at('column-use'))
    await page.play(({ store }) => store.show({ tab: 'all', place: 'list' }))
    await page.run(`${at('menu')}.focus()`)
    await page.key('Enter')
    assert.equal(await page.run(FOCUS), 'menu-paste')
    await page.key('ArrowUp')
    assert.equal(await page.run(FOCUS), 'menu-clear')
    await page.key('Escape')
    assert.equal(await page.run(FOCUS), 'menu')
    for (const [sheet, opener] of [['privacy', 'how'], ['about', 'menu']]) {
      await page.play(({ store }, sheet) => store.show({ sheet }), sheet)
      assert.equal(await page.run(`document.querySelector('dialog h2').innerText.startsWith(${JSON.stringify(t.sheets[sheet].h)})`), true)
      await page.key('Escape')
      assert.deepEqual([await page.run(FOCUS), await page.play(({ store }) => store.view.sheet)], [opener, undefined])
    }
    await page.click(at('menu'))
    const saving = page.file()
    await page.click(at('menu-save'))
    const saved = await saving
    assert.match(saved.name, /\.zumala$/)
    await new Promise(done => setTimeout(done, 700)) // until the browser has kept it
    await page.reload()
    await page.until('window.zumala')
    assert.deepEqual((await people(page)).map(({ nameEn }) => nameEn), ['Huda Al-Warraq', 'Majed Al-Khayyat'])
    await page.click(at('menu'))
    await page.click(at('menu-clear'))
    await page.click(page.control(t.sheets.remove.go))
    await page.until(`zumala.store.doc.sample && document.querySelector('.toast')`)
    assert.equal(await text(page, '.toast'), t.notes.allRemoved)
    await openFile(page, fileURLToPath(await putFile('next.zumala', saved.data)))
    await page.until(`!zumala.store.doc.sample`)
    assert.equal((await people(page)).length, 2)
    await page.close()
  }

  // ---- no list yet: the first name, and the way back to the sample
  {
    const page = await open(), t = TEXTS.en
    await page.click(at('paste'))
    await page.click(at('type-first'))
    assert.equal(await page.run(FOCUS), 'form-nameEn')
    await page.key('Escape')
    assert.equal(await text(page, '.f-note h2'), t.empty.h)
    await page.shot('frame-19-en')
    await page.click(at('empty-type'))
    await page.type('Huda Al-Warraq')
    await page.key('Enter')
    assert.deepEqual((await people(page)).map(({ nameEn }) => nameEn), ['Huda Al-Warraq'])
    await page.close()
  }

  // ---- the link to the code is seen without opening anything, and what is pressed on a phone is large enough. 720 × 450 is a small
  // computer at 200 %.
  for (const [w, h] of [[1440, 900], [1280, 720], [820, 1180], [720, 450], [390, 844], [320, 640]]) for (const lang of ['en', 'ar']) {
    const page = await open({ lang, w, h, mobile: w < 700 })
    const { inside, small } = await page.run(`(() => {
      const link = [...document.querySelectorAll('.f-source')].find(e => e.getClientRects().length), box = link.getBoundingClientRect()
      const tiny = [...document.querySelectorAll('#paper button, .f-places button')].filter(e => e.getClientRects().length).filter(e => {
        const { width, height } = e.getBoundingClientRect(), more = parseFloat(getComputedStyle(e, '::after').inset) || 0
        return height - 2 * Math.min(more, 0) < 44 || width < 44
      })
      return { inside: box.bottom <= innerHeight && box.top >= 0, small: tiny.map(e => e.dataset.key + ' ' + e.offsetHeight) }
    })()`)
    assert.ok(inside, `${w} ${lang}: the link to the code is in sight`)
    if (w < 700) assert.deepEqual(small, [], `${w} ${lang}`)
    await page.shot(`frame-${w}-${lang}`)
    await page.close()
  }

  // ---- 500 people: a letter, a step and the next mistake stay quick
  {
    const page = await open()
    await page.play(({ store }) => {
      const some = store.doc.people
      store.change({
        people: Array.from({ length: 700 }, (_, i) => (
          { ...some[i % 30], id: `p${i + 1}`, number: String(1000 + i), mobile: `052200${String(i).padStart(4, '0')}` }
        )),
      })
    })
    await page.until(`zumala.store.problems().length > 6`)
    assert.ok(await page.run(`document.querySelectorAll('.f-row').length`) < 120, 'only the rows in sight are there')
    const times = await page.run(`(async () => {
      const longest = async act => {
        const from = performance.now()
        act()
        await new Promise(requestAnimationFrame)
        return Math.round(performance.now() - from)
      }
      const rows = document.querySelector('.f-rows'), scrolls = []
      for (let i = 0; i < 20; i++) scrolls.push(await longest(() => { rows.scrollTop += 700 }))
      const walk = await longest(() => zumala.store.show({ person: 'p300' }))
      const next = await longest(() => zumala.frame.nextProblem())
      return { scroll: Math.max(...scrolls), walk, next }
    })()`)
    console.log('700 people, in ms:', JSON.stringify(times))
    // The machines of GitHub are as fast as they like
    if (!process.env.CI) assert.ok(times.scroll < 100 && times.walk < 150 && times.next < 200, JSON.stringify(times))
    await page.run(`document.querySelector('.f-rows').scrollTop = 1e6`)
    await page.until(`document.querySelector('[data-id=p700]')`)
    await page.close()
  }
  // ---- whoever has scrolled on stays there when the mistake in the open box is settled from elsewhere: by a step back, by another tab, or
  // because a long list is still being looked through on a slow computer
  {
    const page = await open()
    await page.play(({ store }) => {
      const [some] = store.doc.people, [firstEn, lastEn] = ['Sami Huda Omar Lina Faris Maha Badr Reem Nasser Salma', 'Haddad Najjar Attar Khalil Saleh Mansour Farah Hamdan Zaki Rashed Amin Nasr Kamal Sabri'].map(one => one.split(' '))
      const [firstAr, lastAr] = ['سامي هدى عمر لينا فارس مها بدر ريم ناصر سلمى', 'حداد نجار عطار خليل صالح منصور فرح حمدان زكي راشد أمين نصر كمال صبري'].map(one => one.split(' '))
      const name = (first, last, i) => `${first[i % 10]} ${last[Math.floor(i / 10)]}`
      store.change({
        people: Array.from({ length: 140 }, (_, i) => ({
          ...some, id: `p${i + 1}`, number: String(1000 + i), mobile: `052200${String(i).padStart(4, '0')}`, email: `n${i}@example.com`,
          nameEn: name(firstEn, lastEn, i), nameAr: i === 29 ? '' : name(firstAr, lastAr, i),
        })),
      })
    })
    await page.until(`zumala.store.problems().some(({ person, field }) => person === 'p30' && field === 'nameAr')`)
    await page.run(`(() => { for (let i = 0; i < 9 && zumala.store.view.person !== 'p30'; i++) zumala.frame.nextProblem() })()`)
    assert.ok(await page.run(`document.querySelector('.f-box')?.contains(document.activeElement)`), 'the box of the mistake is open')
    await page.run(`document.querySelector('.f-rows').scrollTop = 1e6`)
    const far = await page.run(`document.querySelector('.f-rows').scrollTop`)
    await page.play(({ store }) => store.change({
      people: store.doc.people.map(one => (one.id === 'p30' ? { ...one, nameAr: 'سلمى عطار' } : one)),
    }))
    await page.until(`!document.querySelector('.f-box')`)
    const now = await page.run(`document.querySelector('.f-rows').scrollTop`)
    assert.ok(far > 2000 && Math.abs(now - far) < 300, `the list stays where it was: ${far}, ${now}`)
    await page.close()
  }
})
// ---- a long name of an office ends before the number of mistakes, and a usual one has its room, also on the narrowest paper
await onStage(async ({ open }) => {
  for (const lang of ['en', 'ar']) {
    const page = await open({ lang, w: 1280, h: 800 })
    await page.play(({ store }) => store.show({ tab: 'card' }))
    await page.until(`document.querySelector('[data-size=slim] .f-fix')`)
    assert.ok(await page.run(`(name => name.scrollWidth <= Math.ceil(name.getBoundingClientRect().width))(document.querySelector('.f-head h2 > span'))`), lang)
    await page.close()
  }
  for (const [lang, name] of [['en', 'Nakhla Clinic for Physiotherapy and Rehabilitation'], ['ar', 'عيادة نخلة للعلاج الطبيعي وإعادة التأهيل']]) {
    const page = await open({ lang, w: 390, h: 844, mobile: true })
    await page.play(({ store }, name) => store.change({ office: { ...store.doc.office, officeAr: name, officeEn: name } }), name)
    await page.until(`document.querySelector('.f-head h2').textContent === ${JSON.stringify(name)}`)
    assert.ok(await page.run(`(([a, b]) => a.right <= b.left || b.right <= a.left)(
      ['.f-head h2 > span', '.f-fix'].map(one => document.querySelector(one).getBoundingClientRect()))`), `${lang}: the two lie on each other`)
    await page.close()
  }
})
// ---- without the letters and the certificates no word leads there
await onStage(async ({ open }) => {
  const page = await open(), t = TEXTS.en
  await page.click(at('menu'))
  const menu = await text(page, '.f-menu')
  assert.ok(menu.includes(t.menuItems.about) && !menu.includes(t.menuItems.letters), menu)
  await page.key('Escape')
  await page.play(({ store }) => store.show({ tab: 'certificate' }))
  assert.equal(await page.run(`document.querySelectorAll('.f-tick').length`), 0)
}, { without: ['letters', 'certificate'] })
console.log('The paper and the list: everything as it should be.')
