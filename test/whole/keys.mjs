// The whole path once more with the keyboard alone: the Tab key goes from stop to stop, the arrows move inside of a group, Enter or the
// space bar presses. Every stop must have a name for those who hear the page, a line around it for those who see it, and a place in the
// window. And after every press the focus must be somewhere: whoever uses the keyboard must never begin at the top again.
//   node test/whole/keys.mjs
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { putFile } from '../browser/open.mjs'
import { onStage } from '../browser/stage.mjs'
import { handy, walk } from './walk.mjs'

const quoted = JSON.stringify, MOST = 160 // stops from one press to the next
const here = css => `document.activeElement.matches(${quoted(css)})`
/** The group in which arrows move: tabs, choices with one name, the rows of the list. */
const isNear = css => `((now, goal) => {
  const groupOf = e => e.closest('[role=tablist], [role=radiogroup], [role=menu]') ?? (e.matches('.f-row') && e.parentElement)
  return !!goal && now !== goal && ((now.type === 'radio' && now.name === goal.name) || (groupOf(now) && groupOf(now) === groupOf(goal)))
})(document.activeElement, document.querySelector(${quoted(css)}))`
/** Runs in the page: what is wrong with the place where the focus is, for somebody who sees. */
function seen() {
  const e = document.activeElement
  const what = e.dataset.key ?? (e.id || e.outerHTML.slice(0, 90)), wrong = []
  // A date has stops of its own for day, month, year and calendar, and the browser draws the line around the last one
  if (e.matches('iframe, [type=date]')) return { what, wrong }
  // A choice or a file field that is drawn by hand hides the real one, and the line lies around the drawing
  const drawn = [e, ...(e.matches('input') ? [...e.parentElement.children, e.closest('label')] : [])].filter(Boolean).map(one => [one, getComputedStyle(one)])
    .find(([one, style]) => parseFloat(style.outlineWidth) >= 3 && style.outlineStyle === 'solid' && one.offsetWidth + one.offsetHeight > 2)
  if (!drawn) wrong.push('no line around it')
  const { left, right, top, bottom } = (drawn?.[0] ?? e).getBoundingClientRect()
  if (right <= 0 || left >= innerWidth || bottom <= 0 || top >= innerHeight) wrong.push('outside of the window')
  else {
    const x = (Math.max(left, 0) + Math.min(right, innerWidth)) / 2, y = (Math.max(top, 0) + Math.min(bottom, innerHeight)) / 2
    const there = document.elementFromPoint(x, y), own = drawn?.[0] ?? e
    if (there && !own.contains(there) && !there.contains(own) && !e.closest('label')?.contains(there) && !there.closest('canvas, .d-mat, .d-large')
      && !(there.closest('.toast') && what === 'source-below')) { // a message lies on the foot of the list for some seconds, on this link alone
      wrong.push(`covered by ${there.outerHTML.slice(0, 80)}`)
    }
  }
  return { what, wrong }
}

/** What a person does who has no mouse. */
function keyboard(page, open, how) {
  const { run, until } = page, known = new Map()
  let stops = 0
  async function look() {
    const { what, wrong } = await run(`(${seen})()`)
    if (!known.has(what)) {
      const { result: { objectId } } = await page.tell('Runtime.evaluate', { expression: 'document.activeElement' })
      const { nodes } = await page.tell('Accessibility.getPartialAXTree', { objectId, fetchRelatives: false })
      known.set(what, nodes[0]?.name?.value ?? '')
    }
    assert.ok(known.get(what), `${what} has no name`)
    assert.deepEqual(wrong, [], `${what}: ${wrong.join(', ')}`)
  }
  async function reach(css) {
    await until(`document.querySelector(${quoted(css)})`)
    for (let i = 0, ends = 0; i < MOST; i++) {
      if (await run(here(css))) return
      if (await run(isNear(css))) {
        const forward = await run(`!!(document.activeElement.compareDocumentPosition(document.querySelector(${quoted(css)})) & 4)`)
        await page.key(forward ? 'ArrowDown' : 'ArrowUp')
        // Tabs lie beside each other, and in Arabic they begin at the right
        if (await run(`document.activeElement.role === 'tab'`)) await page.key(forward === (how.lang === 'en') ? 'ArrowRight' : 'ArrowLeft')
      } else await page.key('Tab')
      // Behind the last stop come the buttons of the browser itself, and then the first one again
      if (await run('document.activeElement === document.body')) {
        assert.equal(ends++, 0, `${css} is not among the stops of this page`)
        continue
      }
      stops++
      await look()
    }
    throw new Error(`${css} is not among the next ${MOST} stops`)
  }
  async function press(css) {
    const isTick = css.endsWith(' .f-tick'), goal = isTick ? css.slice(0, -' .f-tick'.length) : css
    await reach(goal)
    const isChoice = await run(`document.activeElement.matches('[type=radio], [type=checkbox]')`)
    if (await run(`document.activeElement.matches('[type=radio]:checked, [role=tab][aria-selected=true]')`)) return // the arrows have chosen it
    await page.key(isTick || isChoice ? ' ' : 'Enter')
    await run('new Promise(done => requestAnimationFrame(() => setTimeout(done, 60)))')
    assert.notEqual(await run('document.activeElement.tagName'), 'BODY', `after ${css} the focus is lost`)
  }
  return {
    run, until, key: page.key, type: page.type, click: press, enter: press, stops: () => stops,
    async write(css, words) {
      await reach(css)
      await page.key('End')
      await page.key('Home', { shift: true })
      await page.key('Backspace')
      await page.type(words)
    },
    async give(css, name, data) {
      const field = `document.querySelector(${quoted(css)})`
      if (await run(`${field}.tabIndex >= 0 && ${field}.getClientRects().length > 0`)) await reach(css)
      await page.choose(field, fileURLToPath(await putFile(name, data)))
    },
    async take(act) { const file = page.file(); await act(); return file },
    see: async ({ name, data }) =>
      keyboard(await open({ ...how, at: await putFile(name, data), ready: `document.querySelector('.names')` }), open, how),
    again: async () => keyboard(await open(how), open, how),
    look: async () => {},
  }
}

await onStage(async ({ open }) => {
  for (const lang of ['en', 'ar']) {
    const how = { lang, w: 1366, h: 650 }, page = await open(how), hand = keyboard(page, open, how)
    await page.key('Tab')
    assert.equal(await page.run('document.activeElement.id'), 'skip', 'the first stop leads past the list')
    await page.key('Enter')
    assert.ok(await page.run(`document.querySelector('#desk').contains(document.activeElement)`))
    await walk(hand, lang)
    console.log(`The whole path in ${lang} with the keyboard alone: ${hand.stops()} stops in the first window, each with a name and a line.`)
  }
  // Would a stop without a name and one without a line be noticed?
  for (const [change, why] of [[`e.removeAttribute('aria-label'), e.textContent = ''`, /has no name/], [`e.style.outline = 'none'`, /no line/]]) {
    const page = await open(), hand = handy(keyboard(page, open, { lang: 'en' }))
    await page.run(`(e => { ${change} })(document.querySelector('[data-key=how]')), 1`)
    await assert.rejects(hand.click('[data-key="to-fix"]'), why)
  }
}, { real: true })
