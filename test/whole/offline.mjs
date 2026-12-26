// After one visit the internet is gone, and an office does its whole work: it comes back, pastes a list, copies a signature, downloads the
// files. Afterwards "Remove everything" leaves nothing behind in the browser.
//   node test/whole/offline.mjs
import assert from 'node:assert/strict'
import { TEXTS } from '../../src/app/texts.ts'
import { FILE_NAMES } from '../../src/lib/index.ts'
import { openZip } from '../../src/lib/zip.ts'
import { onStage } from '../browser/stage.mjs'
import { handy, LIST, PEOPLE } from './walk.mjs'

const at = key => `[data-key="${key}"]`
/** Everything that a browser can keep for an address. */
const MEMORY = `(async () => ({
  lists: (await indexedDB.databases()).map(({ name }) => name),
  files: await caches.keys(),
  workers: (await navigator.serviceWorker.getRegistrations()).length,
  words: [...Object.keys(localStorage), ...Object.keys(sessionStorage)],
  cookies: document.cookie,
}))()`
const NOTHING = { lists: [], files: [], workers: 0, words: [], cookies: '' }

await onStage(async ({ open, server }) => {
  const page = await open({ visitor: 'an office' }), hand = handy({ ...page, click: css => page.click(`document.querySelector('${css}')`) })
  const t = TEXTS.en, people = n => hand.until(`document.querySelectorAll('.f-row').length === ${n}`)
  await hand.until('navigator.serviceWorker.controller')
  await server.close()
  await page.tell('Network.clearBrowserCache') // the ordinary memory of the browser may forget at any time

  await page.reload()
  await people(30)
  await hand.click(at('paste'))
  await hand.paste(LIST)
  await hand.until(`document.querySelector('.f-table')`)
  await hand.click(at('column-use'))
  await people(PEOPLE.length)
  assert.equal(await page.run(`[...document.fonts].filter(({ status }) => status === 'loaded').length`), 4, 'the four fonts of the page are there')
  await hand.click(at('tab-signature'))
  await hand.listen()
  await hand.click(at('copy'))
  await hand.until('copied.length')
  assert.match((await hand.copied()).html, /Huda Al-Warraq/)
  // The page for the colleagues needs one more file of the program, which nobody has asked for before
  await hand.click(at('download'))
  await hand.until(`document.querySelector('${at('go')}')`)
  const saved = page.file()
  await hand.click(at('go'))
  const zip = openZip(new Uint8Array((await saved).data)), names = FILE_NAMES.en
  assert.ok(zip.names.includes(`1 ${names.forColleagues}/${names.page}.html`), zip.names.join(', '))
  await hand.says('.d-sheet h2', t.sheets.ready.h)
  await page.key('Escape')
  await page.click(page.control(TEXTS.en.other))
  await hand.until(`document.documentElement.lang === 'ar'`)
  await new Promise(done => setTimeout(done, 700)) // the list is kept half a second after the last change
  await page.reload()
  await people(PEOPLE.length)
  assert.equal(await page.run('document.documentElement.lang'), 'ar')
  assert.ok(Object.entries(await page.run(MEMORY)).some(([, kept]) => kept.length), 'there is something to remove')

  await hand.click(at('menu'))
  await hand.click(at('menu-clear'))
  await page.click(page.control(TEXTS.ar.sheets.remove.go))
  await hand.until(`document.querySelectorAll('.f-row').length === 30 && document.querySelector('.toast')`)
  assert.deepEqual(await page.run(MEMORY), NOTHING)
  console.log('Without the internet: back again, a new list, a signature, all files. Then everything removed, and nothing is left.')
}, { real: true })
