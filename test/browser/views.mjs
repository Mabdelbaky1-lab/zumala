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
/** Two controls with one key: after a drawing or behind a closed sheet the focus could go to the wrong half of the page. */
const SHARED = `[...document.querySelectorAll('[data-key]')].map(e => e.dataset.key).filter((key, i, all) => all.indexOf(key) !== i)`
const DRAWN = `new Promise(done => requestAnimationFrame(() => setTimeout(done, 50)))`

/** Shows one state after the other. look gets the name of each. */
export async function everyView(page, lookAt) {
  const look = async view => {
    assert.deepEqual(await page.run(SHARED), [], `${view}: keys of more than one control`)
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
