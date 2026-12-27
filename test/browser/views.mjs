// Every state that the page can be in, for the tests that look at all of it. Each one is asked for in the way the page itself
// does it, so whatever belongs to it opens too. "making" and "ready" come at the end, with a real download.
import assert from 'node:assert/strict'

const VIEWS = [
  {}, { slip: 'look' }, { paper: 'bring' },
  ...['signature', 'card', 'greeting', 'certificate'].flatMap(tab => [{ tab }, { tab, together: true }]),
  ...[
    ['card', 'front', 'nameEn'], ['card', 'front', 'photo'], ['card', 'back', 'pleaseAr'], ['greeting', 'square', 'greetingAr'],
    ['certificate', 'certificate', 'afterAr'],
  ].map(([tab, page, id]) => ({ tab, part: { page, id } })),
  ...['handout', 'letters', 'privacy', 'about', 'remove'].map(sheet => ({ sheet })),
]
/** The same slips with what an office can choose in them. doc: what is different then. */
const CHOSEN = [
  { slip: 'look', doc: { settings: { card: { look: 'quiet' }, signature: { look: 'quiet' } } } },
  { tab: 'card', doc: { settings: { card: { look: 'lines', format: 'wide', code: 'contact' } } } },
  { tab: 'card', doc: { settings: { card: { code: 'web' } }, office: { web: '' } } },
  { tab: 'card', part: { page: 'back', id: 'code' }, doc: { settings: { card: { format: 'wide', code: 'contact' } } } },
  { tab: 'greeting', doc: { settings: { greeting: { shape: 'chat', letters: 'kufi' } } } },
  { tab: 'certificate', doc: { settings: { certificate: { look: 'awning', letters: 'kufi' } } } },
]
/** Two controls with one key: after a drawing or behind a closed sheet the focus could go to the wrong half of the page. */
const SHARED = `[...document.querySelectorAll('[data-key]')].map(e => e.dataset.key).filter((key, i, all) => all.indexOf(key) !== i)`
/**
 * Letters whose feet or heads are cut off. In Arabic that makes another letter: without its two points ي reads as ى. Runs in the page
 * and gives the texts whose ink is higher or lower than the box that hides whatever leaves it.
 */
function cutOff() {
  const pen = document.createElement('canvas').getContext('2d'), found = new Set(), words = document.createTreeWalker(document.body, 4)
  for (let node; (node = words.nextNode());) {
    const text = node.data.trim(), box = node.parentElement.closest('*')
    if (!text || !box.checkVisibility({ visibilityProperty: true }) || box.closest('.spoken, .heard, script, style')) continue
    let hider = box
    while (hider && getComputedStyle(hider).overflowY === 'visible') hider = hider.parentElement
    // What can be scrolled is not lost, and a box of several lines ends between two of them
    if (!hider || hider === document.body || !['hidden', 'clip'].includes(getComputedStyle(hider).overflowY)) continue
    const range = document.createRange(), style = getComputedStyle(box)
    range.selectNodeContents(node)
    const lines = range.getClientRects(), frame = hider.getBoundingClientRect()
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    pen.lang = box.closest('[lang]')?.lang ?? ''
    const ink = pen.measureText(text), line = lines[lines.length - 1]
    if (!line || lines.length > 1) continue
    const foot = line.top + ink.fontBoundingBoxAscent
    if (foot + ink.actualBoundingBoxDescent > frame.bottom + 0.6 || foot - ink.actualBoundingBoxAscent < frame.top - 0.6) found.add(text)
  }
  return [...found]
}
const DRAWN = `new Promise(done => requestAnimationFrame(() => setTimeout(done, 50)))`

/** Shows one state after the other. look gets the name of each. */
export async function everyView(page, lookAt) {
  const look = async view => {
    assert.deepEqual(await page.run(SHARED), [], `${view}: keys of more than one control`)
    assert.deepEqual(await page.run(`(${cutOff})()`), [], `${view}: letters that are cut off`)
    await lookAt(view)
  }
  for (const view of VIEWS) {
    await page.play(({ store }, view) => {
      store.show({ tab: 'all', place: 'list' }) // closes whatever is open
      store.show(view)
    }, view)
    await page.run(DRAWN)
    await look(JSON.stringify(view))
  }
  for (const { doc, ...view } of CHOSEN) {
    await page.play(({ store }, view, { settings = {}, office }) => {
      const now = store.doc, chosen = Object.entries(settings).map(([kind, next]) => [kind, { ...now.settings[kind], ...next }])
      store.show({ tab: 'all', place: 'list' })
      store.change({ settings: { ...now.settings, ...Object.fromEntries(chosen) }, office: { ...now.office, ...office } })
      store.show(view)
    }, view, doc)
    await page.run(DRAWN)
    await look(JSON.stringify({ ...view, doc }))
    await page.play(({ store }) => store.undo())
  }
  await page.play(({ desk }) => desk.handOut())
  await page.run(DRAWN)
  await page.play(({ store }) => {
    document.querySelector('[data-key=go]').click()
    store.show({ sheet: 'making' })
  })
  await page.until(`document.querySelector('.d-progress')`)
  await look('{"sheet":"making"}')
  await page.until(`zumala.store.view.sheet === 'ready'`, 120)
  await page.run(DRAWN)
  await look('{"sheet":"ready"}')
  await page.play(({ store }) => store.show({ tab: 'all', place: 'list' }))
  await page.run(DRAWN)
}
