// Every state that the page can be in, for the tests that look at all of it. Each one is asked for in the way the page itself
// does it, so whatever belongs to it opens too. "making" and "ready" come at the end, with a real download.
const VIEWS = [
  {}, { slip: 'look' }, { paper: 'bring' },
  ...['signature', 'card', 'greeting', 'certificate'].flatMap(tab => [{ tab }, { tab, together: true }]),
  ...[
    ['card', 'front', 'nameEn'], ['card', 'front', 'photo'], ['card', 'back', 'pleaseAr'], ['greeting', 'square', 'greetingAr'],
    ['certificate', 'certificate', 'afterAr'],
  ].map(([tab, page, id]) => ({ tab, part: { page, id } })),
  ...['handout', 'letters', 'privacy', 'about', 'remove'].map(sheet => ({ sheet })),
]
const DRAWN = `new Promise(done => requestAnimationFrame(() => setTimeout(done, 50)))`

/** Shows one state after the other. look gets the name of each. */
export async function everyView(page, look) {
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
