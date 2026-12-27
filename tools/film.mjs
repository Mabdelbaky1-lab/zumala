// Makes the pictures of both READMEs from the real page, on the day of the design: the moving picture, the still one in its place for
// people who asked their computer for less motion, and one picture for each feature.
//   npm run pictures
import { mkdir, stat, writeFile } from 'node:fs/promises'
import { EVERYONE as SAY } from '../src/lib/say.ts'
import { TEXTS } from '../src/app/texts.ts'
import { putFile } from '../test/browser/open.mjs'
import { onStage } from '../test/browser/stage.mjs'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../test/files/thirty.ts'
import { gif } from './gif.mjs'

const PICTURES = new URL('../docs/pictures/', import.meta.url), WIDTH = 960, WINDOW = { w: 1280, h: 800 }, MOST = 4 * 1024 * 1024
const at = key => `document.querySelector('[data-key="${key}"]')`
const ARROW = `data:image/svg+xml;base64,${btoa('<svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 15 19"><path d="M1 1v14l3.6-3.2 2.5 5.6 2.6-1.1-2.5-5.5 4.9-.4z" fill="#111" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/></svg>')}`

/** The office of thirty of the tests as somebody would have it in Excel, with two mistakes in it: a name without its Arabic, a number twice. */
const LIST = [
  ['Name', 'Name in Arabic', 'Job title', 'المسمى الوظيفي', 'Staff number'],
  ...SAMPLE_PEOPLE.map(({ nameEn, nameAr, titleEn, titleAr, number }) => (
    nameEn.startsWith('Shafiq') ? [nameEn, '', titleEn, 'قصّاص أقمشة', number]
      : nameEn.startsWith('Eng.') ? ['Abdulrahman Al-Sharabati', 'عبدالرحمن الشرباتي', 'Installation Manager', 'مدير التركيب', number]
        : [nameEn, nameAr, titleEn, titleAr, number])),
].map(cells => cells.join('\t')).join('\n')

/** A page with a pointer that a viewer can follow, and every picture that was taken of it. */
async function camera(page, frames) {
  await page.run(`(async () => {
    window.pointer = Object.assign(new Image(), { src: '${ARROW}', alt: '', popover: 'manual' })
    pointer.style.cssText = 'position: fixed; inset: auto; margin: 0; padding: 0; border: 0; background: none; overflow: visible; pointer-events: none; left: 640px; top: 620px'
    document.body.append(pointer)
    await pointer.decode()
    pointer.showPopover()
  })()`)
  let where = { x: 640, y: 620 }
  const take = async ms => { frames.push({ png: await page.photo(), ms }) }
  const settle = () => page.run(`new Promise(done => setTimeout(() => { document.getAnimations().forEach(one => one.finish()); requestAnimationFrame(() => done(1)) }, 160))`)
  return {
    take, settle,
    /** Moves the pointer to a control and presses it. shown: how long the result is looked at. */
    async press(find, shown = 500) {
      await settle()
      const to = await page.run(`(({ x, y, width, height }) => ({ x: x + Math.min(width / 2, 60), y: y + height / 2 }))(${find}.getBoundingClientRect())`)
      for (const share of [0.45, 1]) {
        await page.run(`pointer.style.left = '${where.x + (to.x - where.x) * share}px', pointer.style.top = '${where.y + (to.y - where.y) * share}px', 1`)
        await take(45)
      }
      where = to
      await take(110)
      await page.click(find)
      await page.run(`pointer.hidePopover(), pointer.showPopover(), 1`) // it stays above a window that opens
      if (shown) { await settle(); await take(shown) }
    },
    /** The woven name is uncovered step by step, as fast as on the page. */
    async weave(shown) {
      const steps = 7
      await page.run(`weaving = document.getAnimations().filter(one => one.animationName?.startsWith('d-weave')), weaving.forEach(one => one.pause()), weaving.length`)
      for (let i = 1; i <= steps; i++) {
        await page.run(`new Promise(done => { weaving.forEach(one => { one.currentTime = ${(600 * i) / steps - 1} }); requestAnimationFrame(() => done(1)) })`)
        await take(65)
      }
      await settle()
      await take(shown)
    },
    async write(words, each = 60) {
      const parts = words.match(/.{1,3}/g)
      for (const part of parts) { await page.tell('Input.insertText', { text: part }); await take(each) }
    },
  }
}

/** openTwo: the page as everybody finds it. open: the page with the office of thirty. */
async function film(openTwo, open, lang) {
  const t = TEXTS[lang], frames = [], how = { lang, ...WINDOW, still: false }

  // ---- Two names, and each weaves its own band on every piece
  const page = await openTwo(how), scene = await camera(page, frames)
  await scene.settle()
  await page.play(({ store }) => { store.show({ person: 'p2' }); store.show({ person: 'p1' }) })
  await scene.weave(700)
  for (const id of ['p2', 'p1']) { await scene.press(at(`row-${id}`), 0); await scene.weave(600) }

  // ---- A list comes in, and two circles are put right
  await scene.press(at('paste'), 350)
  await page.run(`(data => { data.setData('text/plain', ${JSON.stringify(LIST)}); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })) })(new DataTransfer())`)
  await page.until(`document.querySelector('.f-table')`)
  await scene.settle()
  await scene.take(700)
  await page.play(({ store }, office) => store.on('doc', () => { if (!store.doc.sample && !store.doc.office.officeEn) store.change({ office }) }), { officeEn: SAMPLE_OFFICE.officeEn, officeAr: SAMPLE_OFFICE.officeAr })
  await scene.press(at('column-use'), 0)
  await page.play(({ store }) => store.show({ tab: 'all', place: 'list' }))
  await page.run(`[...document.querySelectorAll('[data-key^="line-photo.missing"]')].at(-1).click(), 1`) // "Make the cards without photos"
  await page.until(`document.querySelector('.f-fix')?.innerText.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(t.toFix(2))}`)
  await page.run(`document.querySelector('.toast')?.remove(), 1`)
  await scene.settle()
  await scene.take(400)
  await scene.press(at('to-fix'), 200)
  for (const [field, words] of [['#f-fix-0', 'شفيق موندال'], ['#f-fix-1', '0119']]) {
    await page.run(`(field => { field.focus(); field.select() })(document.querySelector('${field}')), 1`)
    await scene.write(words, 80)
    await scene.press(at('fix-save'), 450)
  }

  // ---- The greeting of everybody at once
  await scene.press(at('tab-greeting'), 450)
  await scene.press(at('together-true'), 700)
  await scene.press(at('d-greeting-scene'), 700)
  await scene.press(at('d-greeting-picture'), 900)
  await page.close()

  // ---- A colleague finds the own name, copies the signature, and has the greeting beside it
  const office = await open({ lang, ...WINDOW }), saving = office.file(60)
  await office.play(({ desk }) => desk.handOut())
  await office.until(`document.querySelectorAll('.d-size').length > 4`) // they come a moment later and push the button down
  await office.click(at('see'))
  const { name, data } = await saving
  await office.close()
  const colleague = await open({ ...how, at: await putFile(name, data), ready: `document.querySelector('.names')` }), last = await camera(colleague, frames)
  await last.settle()
  await last.take(400)
  await last.press(`document.querySelector('#search')`, 100)
  await colleague.run(`document.querySelector('#search').focus()`)
  await last.write(lang === 'ar' ? 'هدى' : 'Huda', 110)
  await last.press(`document.querySelector('.names li button')`, 0)
  await colleague.until(`document.querySelector('.greeting img')?.naturalWidth && document.querySelector('.signature').shadowRoot.querySelector('table')`)
  await last.settle()
  await last.take(450)
  await last.press(`[...document.querySelectorAll('button')].find(e => e.innerText.trim() === ${JSON.stringify(SAY.copy[lang])})`, 1500)
  await colleague.close()
  return frames
}

const save = async (name, data) => { await writeFile(new URL(name, PICTURES), data); console.log(`${name}, ${Math.round(data.length / 1024)} KB`) }
/** Slower to make than a picture for a test, and smaller. */
const still = async (page, clip) => Buffer.from((await page.tell('Page.captureScreenshot', { format: 'png', ...(clip && { clip: { scale: 1, ...clip } }) })).data, 'base64')

await mkdir(PICTURES, { recursive: true })
await onStage(({ open: openTwo }) => onStage(async ({ open }) => {
  for (const lang of ['en', 'ar']) {
    const frames = await film(openTwo, open, lang), moving = gif(frames, WIDTH), seconds = frames.reduce((sum, { ms }) => sum + ms, 0) / 1000
    if (moving.length > MOST) throw new Error(`zumala-${lang}.gif has ${moving.length} bytes, and ${MOST} are the most`)
    await save(`zumala-${lang}.gif`, moving)
    console.log(`    ${frames.length} pictures, ${seconds.toFixed(1)} s`)
    if (process.env.FRAMES) for (const [i, { png }] of frames.entries()) await writeFile(new URL(`../dist-shots/film-${lang}-${String(i).padStart(3, '0')}.png`, import.meta.url), png)

    const first = await openTwo({ lang, ...WINDOW })
    await first.run('new Promise(done => setTimeout(done, 300))')
    await save(`zumala-${lang}.png`, await still(first))
    await first.close()
    const page = await open({ lang, ...WINDOW })
    const shoot = async (name, view) => {
      await page.play(({ store }, view) => { store.show({ tab: 'all', place: 'list' }); store.show(view) }, view)
      await page.run('document.activeElement.blur(), new Promise(done => setTimeout(done, 700))') // no line around a button that nobody has pressed
      await save(`${name}-${lang}.png`, await still(page))
    }
    await shoot('download', { sheet: 'handout' })
    await shoot('arabic', { tab: 'card', person: 'p4' })
    await shoot('greetings', { tab: 'greeting', together: true })
    await page.play(({ store }) => {
      const { settings } = store.doc
      store.change({ settings: { ...settings, signature: { look: 'lines' }, card: { look: 'lines', format: 'wide', code: 'web' } } })
    })
    await shoot('styles', { tab: 'card', person: 'p4', together: false })
    await page.close()
  }
}), { two: true })
