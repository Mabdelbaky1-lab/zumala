// The two invented people that the page opens with: what is said about them, how they leave, and that whatever somebody adds to them or
// types over them is kept. All other tests of the screens begin with the office of thirty.
//   node test/browser/two.mjs
import assert from 'node:assert/strict'
import { TEXTS } from '../../src/app/texts.ts'
import { onStage } from './stage.mjs'

const wait = ms => new Promise(done => setTimeout(done, ms)), SAVED = 700 // ms, a little more than it takes until a change is kept
const at = key => `document.querySelector('[data-key="${key}"]')`
const text = (page, find) => page.run(`document.querySelector(${JSON.stringify(find)})?.innerText.replace(/\\s+/g, ' ').trim()`)
/** Everybody in the list, the invented ones with a star, and the name of the company. */
const list = page => page.play(({ store }) => [...store.doc.people.map(({ nameEn, nameAr, sample }) => `${nameEn ?? nameAr}${sample ? '*' : ''}`), store.doc.office.officeEn ?? ''])
const isKept = page => page.run(`indexedDB.databases().then(all => all.length > 0)`)
const comeBack = async page => { await wait(SAVED); await page.reload(); await page.until('window.zumala') }
const paste = (page, words) => page.run(`(data => {
  data.setData('text/plain', ${JSON.stringify(words)})
  document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
})(new DataTransfer())`)
const addSomebody = async (page, name) => {
  await page.click(at('add-row'))
  assert.deepEqual(await page.run(`[${at('form-number')}.value, ${at('form-email')}.value]`), ['', ''], 'nothing is taken from the invented ones')
  await page.type(name)
  await page.click(at('form-save'))
}
const TWO = ['Huda Al-Warraq*', 'Ziad Al-Farran*', 'Ghaima Shades']

await onStage(async ({ open }) => {
  for (const lang of ['en', 'ar']) for (const [w, h] of [[1440, 900], [390, 844]]) {
    const t = TEXTS[lang], page = await open({ lang, w, h, mobile: w < 700 }), press = w < 700 ? page.tap : page.click
    assert.equal(await page.run(`document.querySelectorAll('.f-row').length`), 2)
    assert.equal(await text(page, '.f-note p'), lang === 'en' ? 'Huda Al-Warraq and Ziad Al-Farran are only samples.' : 'هدى الوراق وزياد الفران مثالان للتجربة فقط.')
    await page.shot(`two-${lang}-${w}`)
    await press(at('samples-gone'))
    assert.equal(await text(page, '.f-note h2'), t.empty.h)
    assert.equal(await page.run('document.activeElement.dataset.key'), 'empty-type', 'whoever uses the keyboard goes on from here')
    assert.equal(await text(page, '.toast'), `${t.samples.gone} ${t.undo}`)
    await page.close()
  }
  console.log('Two people at first, a sentence about them, and one press takes both away: in both languages, with a mouse and with a finger.')

  // ---- They do not come back by themselves, and nothing is kept of them alone
  const page = await open()
  await page.play(({ store }) => store.change({ settings: { ...store.doc.settings, colour: '#1d6b57' } }))
  await page.play(({ store }) => store.change({ people: store.doc.people.map(person => ({ ...person, mobile: '+966 00 123 4522' })) }))
  await wait(SAVED)
  assert.equal(await isKept(page), false, 'whoever plays with the sample leaves nothing behind')
  await page.click(at('samples-gone'))
  await comeBack(page)
  assert.deepEqual(await list(page), [''], 'the list stays empty at the next visit')
  await page.click(at('paste'))
  assert.equal(await text(page, '[data-key=bring-back]'), TEXTS.en.bring.backOwn)
  await page.click(at('bring-back'))
  await page.click(at('empty-back'))
  await page.until('zumala.store.doc.people.length')
  assert.deepEqual(await list(page), TWO)
  await comeBack(page)
  assert.deepEqual([await list(page), await isKept(page)], [TWO, false])

  // ---- One after the other, by hand
  for (const left of [1, 0]) {
    await page.play(({ frame, store }) => frame.openPerson(store.doc.people[0].id))
    await page.click(at('form-remove'))
    assert.equal(await page.play(({ store }) => store.doc.people.length), left)
    if (left) assert.equal(await text(page, '.f-note button'), TEXTS.en.samples.remove(1))
  }
  await comeBack(page)
  assert.deepEqual(await list(page), [''])
  await page.close()

  // ---- Somebody writes himself into the list beside them
  const own = await open()
  await addSomebody(own, 'Sara Al-Own')
  assert.deepEqual(await list(own), ['Huda Al-Warraq*', 'Ziad Al-Farran*', 'Sara Al-Own', 'Ghaima Shades'])
  await comeBack(own)
  assert.deepEqual(await list(own), ['Huda Al-Warraq*', 'Ziad Al-Farran*', 'Sara Al-Own', 'Ghaima Shades'], 'what was typed is still there, and so is the mark')
  await own.play(({ desk }) => desk.handOut())
  await own.until(at('samples-gone-too'))
  assert.match(await text(own, '.d-sheet footer'), /^Huda Al-Warraq and Ziad Al-Farran are only samples\. Remove both samples/)
  await own.click(at('samples-gone-too'))
  await own.until(`!${at('samples-gone-too')}`)
  assert.deepEqual([await list(own), await own.run('document.activeElement.dataset.key')], [['Sara Al-Own', ''], 'go'])
  assert.match(await text(own, '.d-sheet footer'), new RegExp(TEXTS.en.sheets.handout.addName))
  await comeBack(own)
  assert.deepEqual(await list(own), ['Sara Al-Own', ''])
  await own.close()

  // ---- Or over one of them
  const over = await open()
  await over.play(({ frame }) => frame.openPerson('p1', 'nameEn'))
  for (const [field, name] of [['nameEn', 'Sara Al-Own'], ['nameAr', 'سارة العون']]) {
    await over.run(`${at(`form-${field}`)}.focus(), ${at(`form-${field}`)}.select(), 1`)
    await over.tell('Input.insertText', { text: name })
  }
  await over.click(at('form-save'))
  assert.deepEqual(await list(over), ['Sara Al-Own', 'Ziad Al-Farran*', 'Ghaima Shades'])
  assert.equal(await text(over, '.f-note p'), 'Ziad Al-Farran is only a sample.')
  await comeBack(over)
  await over.click(at('samples-gone'))
  assert.deepEqual(await list(over), ['Sara Al-Own', ''])
  assert.equal(await over.play(({ store }) => store.view.slip), 'look', 'the invented company has left, and now the own one is asked for')
  await over.close()

  // ---- The company first, then the list: nothing that was typed is lost
  const company = await open()
  await company.play(({ store }) => store.show({ slip: 'look' }))
  await company.run(`${at('officeEn')}.focus(), ${at('officeEn')}.select(), 1`)
  await company.tell('Input.insertText', { text: 'Own Office' })
  await company.until(`zumala.store.doc.office.officeEn === 'Own Office'`)
  await comeBack(company)
  assert.deepEqual(await list(company), ['Huda Al-Warraq*', 'Ziad Al-Farran*', 'Own Office'])
  await company.click(at('paste'))
  await paste(company, 'Name\tMobile\nSara Al-Own\t0522000901\nOmar Al-Own\t0522000902')
  await company.until(at('column-use'))
  await company.click(at('column-use'))
  assert.deepEqual(await list(company), ['Sara Al-Own', 'Omar Al-Own', 'Own Office'])
  assert.deepEqual(await company.play(({ store }) => [store.doc.office, store.doc.sample]), [{ officeEn: 'Own Office', home: 'SA' }, false], 'nothing of the invented company')
  await company.close()

  // ---- A list comes over the two and somebody real
  const mixed = await open()
  await addSomebody(mixed, 'Sara Al-Own')
  const id = await mixed.play(({ store }) => store.doc.people.at(-1).id)
  await mixed.click(at('paste'))
  await paste(mixed, 'Name\tStaff number\tE-mail\nOmar Al-Own\t0201\tomar@own.example\nSara Al-Own\t0202\tsara@own.example')
  await mixed.until(at('column-use'))
  await mixed.click(at('column-use'))
  assert.deepEqual(await list(mixed), ['Omar Al-Own', 'Sara Al-Own', ''])
  assert.equal(await mixed.play(({ store }) => store.doc.people[1].id), id, 'she is still the same person')
  await mixed.click(at('add-row'))
  assert.deepEqual(await mixed.run(`[${at('form-number')}.value, ${at('form-email')}.value]`), ['0203', '@own.example'], 'and now the next number is known')
  await mixed.close()
  console.log('Nothing is kept of the two alone. Whoever is added, typed over them or pasted is kept, and their company leaves with them.')
}, { two: true })
