// Every state that the page can be in, for the tests that look at all of it. Each one is asked for in the way the page itself
// does it, so whatever belongs to it opens too. "making" and "ready" are missing, because they come with a download.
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
}
