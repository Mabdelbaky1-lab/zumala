// The stage for the tests of the screens: the real page, on a server of its own, in Chrome, on the day that the design shows.
//
//   await onStage(async ({ open }) => {
//     const page = await open({ lang: 'ar' })
//     await page.click(page.control(TEXTS.ar.tabs.card))
//     await page.shot('desk-card-ar')
//     await page.play(({ store }, tab) => store.show({ tab }), 'card')
//     await page.run(`zumala.files['src/app/kept.ts'].kept()`)
//     assert.deepEqual(await page.fonts('h1, h2'), ['Alyamama'])
//   })
//
// It begins with the office of thirty of test/files/thirty.ts in the place of our two people, because most tests are about a whole list.
//
// shot() writes into dist-shots/, and tools/side.mjs puts the picture beside the one of the design. It fails when the page is wider than
// its window. play() runs a function of the test in the page, with the store, the three parts and everything from dom.ts, run() any
// code: what each file of the program offers is there. fonts() names the fonts that these letters are really drawn with, or all
// letters when it gets no word.
// Afterwards every page must have said nothing, and must have asked nobody else for anything. When a test fails, there is a picture of
// every open window: dist-shots/failed-<test>-1.png.
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, write } from '../../tools/build.mjs'
import { chrome } from '../../tools/chrome.mjs'
import { serve } from '../../tools/serve.mjs'

const PROJECT = new URL('../../', import.meta.url)
const SHOTS = new URL('dist-shots/', PROJECT)
let stages = 0
const FAILED = `failed-${basename(process.argv[1], '.mjs')}-`
/**
 * The clock begins in the morning of 24 December 2026 and goes on from there. So the next occasion and all dates are those of the design.
 */
const CLOCK = `{ const real = Date, shift = new real(2026, 11, 24, 9) - real.now()
  Date = class extends real {
    constructor(...given) { super(...(given.length ? given : [real.now() + shift])) }
    static now() { return real.now() + shift }
  } }\n`

/** Code that finds the one control with this name, as somebody would who hears the page. within: code for the element to look in. */
const control = (name, within = `[...document.querySelectorAll('dialog[open]')].at(-1) ?? document`) => `((name, within) => {
  const nameOf = e => (e.getAttribute('aria-label') ?? e.labels?.[0]?.innerText ?? e.innerText).replace(/\\s+/g, ' ').trim()
  const kinds = 'a[href], button, input, select, textarea, summary, [role=tab], [role^=menuitem], [role=option], [role=button]'
  const all = [...within.querySelectorAll(kinds)].filter(e => e.getClientRects().length)
  const found = all.filter(e => nameOf(e) === name)
  if (found.length === 1) return found[0]
  throw new Error((found.length || 'No') + ' controls are called “' + name + '”. There are: ' + all.map(nameOf).join(' | '))
})(${JSON.stringify(name)}, ${within})`

/**
 * without: parts that are switched off in open.ts, as in ['certificate']. real: the page as the public gets it, without window.zumala, so
 * a test can only do what a person does. two: it begins with our two people, as it does for the public.
 */
export async function onStage(play, { without = [], real = false, two = real } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'zumala-stage-')), site = pathToFileURL(join(folder, 'site/')), pages = []
  let visitors = 0, server, browser
  /** Builds the page and puts it on the server. changes: places that read differently this time, [file, old, new]. */
  async function goPublic(changes = []) {
    const files = await build({ test: !real, root: changes.length || !two ? await copyWith(changes, folder, two) : PROJECT })
    await write(files, site)
    return files
  }

  /**
   * A window with the page. Everybody who opens one is somebody new, unless visitor says who it is.
   * still: nothing moves, so a picture and a click are never in the middle of a movement. dark: the computer is set to dark. Its real
   * settings play no part. at: a place on the server, or the whole address of a file on this computer.
   */
  async function open({
    lang = 'en', w = 1440, h = 900, scale = 1.5, first = '', visitor = `visitor ${++visitors}`, still = true, dark = false, at = '',
    ready = real ? `document.querySelector('.f-row')` : 'window.zumala', ...more
  } = {}) {
    const page = await browser.page('about:blank', { lang, w, h, scale, first: CLOCK + first, visitor, zone: 'Asia/Riyadh', ...more })
    const { close } = page
    pages.push(Object.assign(page, {
      control, shot: async name => { await fits(page, name); return shot(page, name) },
      play: (act, ...given) => page.run(`(${act})({ ...zumala, ...zumala.files['src/app/dom.ts'] }, ...${JSON.stringify(given)})`),
      fonts: (find = 'body *') => fontsOf(page, find),
      close: () => { behaved(page, server.address); pages.splice(pages.indexOf(page), 1); return close() },
    }))
    const settings = { 'prefers-reduced-motion': still ? 'reduce' : 'no-preference', 'prefers-color-scheme': dark ? 'dark' : 'light' }
    await page.tell('Emulation.setEmulatedMedia', { features: Object.entries(settings).map(([name, value]) => ({ name, value })) })
    await page.goto(at.startsWith('file:') ? at : server.address + at)
    await page.until(ready)
    return page
  }

  try {
    // So nobody looks at a mistake that is repaired.
    for (const old of await readdir(SHOTS).catch(() => [])) if (old.startsWith(FAILED)) await rm(new URL(old, SHOTS))
    const files = await goPublic(without.map(part => ['src/app/open.ts', `${part}: true`, `${part}: false`]))
    server = await serve(site, process.env.PORT ? Number(process.env.PORT) + 2 * stages++ : 0) // one stage can stand inside of another
    browser = await chrome()
    await play({ open, goPublic, files, server, browser })
    for (const page of pages) behaved(page, server.address)
  } catch (error) {
    for (const [i, page] of pages.entries()) {
      const said = page.log.length ? `. The page has said: ${page.log.join(' | ').slice(0, 800)}` : ''
      console.error(`Window ${i + 1} when the test failed: ${await shot(page, FAILED + (i + 1))}${said}`)
    }
    throw error
  } finally {
    await browser?.close()
    await server?.close()
    await rm(folder, { recursive: true, force: true })
  }
}

function behaved({ log, asked }, address) {
  assert.deepEqual(log, [], 'the page has said something')
  assert.deepEqual(
    asked.filter(url => !url.startsWith(address) && !/^(about|data|blob|file):/.test(url)),
    [],
    'the page has asked somebody else for something',
  )
}

/** Nobody has to push the page sideways. innerWidth would not tell: on a phone it grows with the page. */
async function fits(page, name) {
  const [wide, window] = await page.run('(({ scrollWidth, clientWidth }) => [scrollWidth, clientWidth])(document.documentElement)')
  assert.ok(wide <= window, `${name}: the page is ${wide} px wide, its window ${window} px`)
}

/** One that is not ours says so: “Geeza Pro of this computer”. A file with all weights calls itself after the lightest one. */
async function fontsOf({ tell }, find) {
  for (const part of ['DOM', 'CSS']) await tell(`${part}.enable`)
  const { root } = await tell('DOM.getDocument')
  const { nodeIds } = await tell('DOM.querySelectorAll', { nodeId: root.nodeId, selector: find })
  const found = new Set()
  for (const nodeId of nodeIds)
    for (const { familyName, isCustomFont } of (await tell('CSS.getPlatformFontsForNode', { nodeId })).fonts)
      found.add(isCustomFont ? familyName.replace(/ Light$/, '') : `${familyName} of this computer`)
  return [...found].sort()
}

async function shot(page, name) {
  const file = new URL(`${name}.png`, SHOTS)
  await mkdir(SHOTS, { recursive: true })
  await writeFile(file, await page.photo())
  return fileURLToPath(file)
}

async function copyWith(changes, folder, two) {
  const copy = pathToFileURL(join(folder, 'project/'))
  for (const part of ['src', 'fonts', 'public', 'LICENSE', 'THIRD-PARTY.md']) await cp(new URL(part, PROJECT), new URL(part, copy), { recursive: true })
  if (!two) {
    const thirty = await readFile(new URL('test/files/thirty.ts', PROJECT), 'utf8')
    await writeFile(new URL('src/lib/sample.ts', copy), thirty.replaceAll('../../src/lib/', './'))
  }
  for (const [name, old, fresh] of changes) {
    const file = new URL(name, copy), code = await readFile(file, 'utf8')
    assert.equal(code.split(old).length, 2, `“${old}” stands in ${name} once`)
    await writeFile(file, code.replace(old, fresh))
  }
  return copy
}
