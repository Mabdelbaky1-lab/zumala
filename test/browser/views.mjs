// Every state that the page can be in, for the tests that look at all of it. Only two are missing, because they come with a
// download: the bar while it is made, and "ready".
const FIRST = { tab: 'all', together: false, paper: 'list', slip: undefined, part: undefined, sheet: undefined }
const VIEWS = [
  {}, { together: true }, { paper: 'bring' }, { slip: 'crop' }, { tab: 'card', slip: 'part', part: { page: 'front', id: 'nameEn' } },
  ...['signature', 'card', 'greeting', 'certificate'].flatMap(tab => [{ tab }, { tab, slip: tab }, { tab, slip: 'look' }]),
  ...['handout', 'letters', 'privacy', 'about', 'remove'].map(sheet => ({ sheet })),
]
const DRAWN = `new Promise(done => requestAnimationFrame(() => setTimeout(done, 50)))`

/** Shows one state after the other. look gets the name of each. */
export async function everyView(page, look) {
  for (const view of VIEWS) {
    await page.play(({ store }, view) => store.show(view), { ...FIRST, ...view })
    await page.run(DRAWN)
    await look(JSON.stringify(view))
  }
}
