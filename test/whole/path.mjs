// The whole path in Chrome on the page as the public gets it, with a real mouse, real keys and real files: walk.mjs says where it leads.
// In both languages, which must end with the same data, and on a phone with a finger.
//   node test/whole/path.mjs
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { putFile } from '../browser/open.mjs'
import { onStage } from '../browser/stage.mjs'
import { walk, walkOnPhone } from './walk.mjs'

const quoted = JSON.stringify

/** What a person does in this window. how: for open(), when another window is needed. */
function handOf(page, open, how) {
  const press = css => page[how.mobile ? 'tap' : 'click'](`document.querySelector(${quoted(css)})`), { run, until, key, type } = page
  return {
    run, until, key, type, click: press,
    async give(css, name, data) {
      await page.choose(`document.querySelector(${quoted(css)})`, fileURLToPath(await putFile(name, data)))
    },
    async take(act) { const file = page.file(); await act(); return file },
    async see({ name, data }) {
      const ready = `document.querySelector('.names')`
      return handOf(await open({ ...how, at: await putFile(name, data), ready }), open, how)
    },
    again: async () => handOf(await open(how), open, how),
    look: name => page.shot(`path-${name}-${how.lang}`),
  }
}

await onStage(async ({ open, server }) => {
  const ends = {}
  for (const [lang, h] of [['en', 900], ['ar', 650]]) { // 1366 × 650 is what a usual laptop of an office shows
    const how = { lang, w: h === 650 ? 1366 : 1440, h }
    ends[lang] = await walk(handOf(await open(how), open, how), lang)
    console.log(`The whole path in ${lang}, ${how.w} × ${how.h}: ${ends[lang].people.length} people at the end.`)
  }
  assert.deepEqual(ends.ar, ends.en, 'both languages end with the same data')

  for (const lang of ['en', 'ar']) {
    const how = { lang, w: 390, h: 844, mobile: true, scale: 2 }
    await walkOnPhone(handOf(await open(how), open, how), lang)
    console.log(`On a phone in ${lang}: looked, fixed two mistakes, downloaded.`)
  }

  // Would a request to somebody else be noticed? A page with one, once stopped by its rule and once without it.
  for (const enabled of [false, true]) {
    const page = await open()
    await page.tell('Page.setBypassCSP', { enabled })
    await page.reload()
    await page.run(`new Promise(done => { const image = new Image(); image.onload = image.onerror = done; image.src = 'https://example.com/x.png' }).then(() => 1)`)
    assert.throws(() => page.close(), enabled ? /./ : /the page has said something/)
    if (enabled) assert.ok(page.asked.includes('https://example.com/x.png'))
    page.log.length = page.asked.length = 0
    await page.close()
  }
  const strangers = server.asked.filter(path => !path.startsWith('/zumala/'))
  assert.deepEqual(strangers, [])
  console.log('No request has left the page, and one that was built in was noticed.')
}, { real: true })
