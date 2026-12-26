// Looks at every state of the page, in both languages and in every width, for what keeps somebody from using it: pale letters, controls
// without a name, press areas that a thumb misses, headings out of order, text that is cut off, a number that reads the wrong way in
// Arabic, and anything that moves although the computer asks for stillness.
//   node test/whole/audit.mjs            all widths
//   node test/whole/audit.mjs 390 1440   only these
import assert from 'node:assert/strict'
import { TEXTS } from '../../src/app/texts.ts'
import { partName } from '../../src/lib/index.ts'
import { putFile } from '../browser/open.mjs'
import { everyView } from '../browser/views.mjs'
import { onStage } from '../browser/stage.mjs'

/** 720 × 450 is a small laptop at 200 %. */
const SIZES = [[1920, 1080], [1440, 900], [1280, 720], [1024, 768], [820, 1180], [720, 450], [390, 844], [320, 640]]

/** Runs in the page. Gives a line for everything that is wrong, each beginning with the name of its rule. */
function look(least) {
  const found = [], seen = e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  const wrong = (rule, e, what = '') => found.push(`${rule}: ${e.dataset?.key ?? (e.className || e.tagName)} “${(e.ariaLabel ?? e.textContent ?? '').trim().slice(0, 50)}” ${what}`.trim())
  const all = [...document.querySelectorAll('body *')].filter(e => !e.closest('.spoken, .heard, .skip, script, style, svg') && seen(e))

  // ---- Colours, as they lie on each other
  const numbers = colour => colour.match(/[\d.]+/g).map(Number)
  const over = ([r, g, b, a = 1], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)]
  const light = rgb => rgb.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((a, b) => b - a); return (x + 0.05) / (y + 0.05) }
  /** The yellow of what is chosen is a drawing below the words. */
  const drawn = e => {
    const marker = [...e.children].find(one => one.matches('.marker'))
    const styles = marker ? [getComputedStyle(marker, '::before')] : ['::before', '::after'].map(which => getComputedStyle(e, which)).filter(style => style.zIndex < 0)
    return styles.filter(({ content, display }) => content !== 'none' && display !== 'none').map(style => { const [r, g, b, a = 1] = numbers(style.backgroundColor); return [r, g, b, a * style.opacity] })
  }
  function ground(e) {
    const layers = []
    for (let at = e; at; at = at.parentElement) {
      layers.push(...drawn(at), numbers(getComputedStyle(at).backgroundColor))
      if ((layers.at(-1)[3] ?? 1) === 1) break
    }
    return layers.reverse().reduce((below, layer) => over(layer, below), [255, 255, 255])
  }
  const words = e => [...e.childNodes].filter(node => node.nodeType === 3 && node.data.trim())
  for (const e of all) {
    const style = getComputedStyle(e), isOff = e.closest(':disabled, [aria-hidden=true]')
    if (!isOff && (words(e).length || e.matches('input:not([type=checkbox], [type=radio], [type=color], [type=range]), select'))) {
      const below = ground(e), ratio = contrast(over(numbers(style.color), below), below)
      if (ratio < 4.5) wrong('pale letters', e, ratio.toFixed(2))
    }
    if (!isOff && e.matches('.input')) {
      const ratio = contrast(over(numbers(style.borderTopColor), ground(e.parentElement)), ground(e.parentElement))
      if (ratio < 3) wrong('a field without an edge', e, ratio.toFixed(2))
    }
    // Text that leaves its box to the side and is hidden there, without the three dots that say so
    if (words(e).length && e.scrollWidth > e.clientWidth + 1 && style.overflowX !== 'visible' && style.overflowX !== 'auto' && style.textOverflow !== 'ellipsis') {
      wrong('text that is cut off', e, `${e.scrollWidth} px in ${e.clientWidth} px`)
    }
  }

  // ---- What is pressed
  const inside = (e, box) => box.left < e.left + 1 && box.right > e.right - 1
  for (const e of all.filter(e => e.matches('button, a[href], select, input, summary, [role=button]') && !e.disabled && !e.closest('[aria-hidden=true]'))) {
    if (e.matches('.d-grip')) continue // the name of a painted part, for the keyboard. A hand presses the picture, and the nearest part answers
    if (e.matches('[tabindex="-1"]') && !e.matches('[role=tab], [role^=menuitem]')) continue
    const more = -Math.min(0, parseFloat(getComputedStyle(e, '::after').inset) || 0), label = e.closest('label')
    const [own, whole] = [e, label ?? e].map(one => one.getBoundingClientRect()), box = inside(own, whole) ? whole : own
    // A link inside of a sentence is as high as its line
    const isInText = e.matches('.link, a') && [...e.parentElement.childNodes].some(node => node.nodeType === 3 && node.data.trim())
    if (!isInText && (box.height + 2 * more < least - 0.5 || box.width + 2 * more < least - 0.5)) {
      wrong('a small press area', e, `${Math.round(box.width + 2 * more)} × ${Math.round(box.height + 2 * more)}`)
    }
  }

  /** What is pushed or stays in place together. Two controls of one such place never lie on each other. */
  const placeOf = e => { for (let at = e.parentElement; at; at = at.parentElement) if (/sticky|fixed|absolute/.test(getComputedStyle(at).position) || getComputedStyle(at).overflowY !== 'visible') return at }
  const controls = all.filter(e => e.matches('button:not(.d-grip), a[href], select, .input')).map(e => ({ e, place: placeOf(e), box: e.getBoundingClientRect() }))
  for (const [i, a] of controls.entries()) for (const b of controls.slice(i + 1)) {
    const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left), down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
    if (a.place === b.place && across > 1 && down > 1 && !a.e.contains(b.e)) wrong('two controls on each other', b.e, `${Math.round(across)} px over ${a.e.dataset.key}`)
  }

  // ---- Order
  const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id)
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) found.push(`an id twice: ${id}`)
  let last = 1 // on a phone the paper with the name of the page lies behind, and the results begin with the second level
  for (const e of [...document.querySelectorAll('h1, h2, h3, h4')].filter(seen)) {
    const level = Number(e.tagName[1])
    if (level > last + 1) wrong('a heading out of order', e, `h${last} to h${level}`)
    last = level
  }

  // ---- Numbers inside of Arabic: "+966 00", "54 × 85.6" and "2026-12-24" always read from the left to the right
  for (const e of all.filter(e => getComputedStyle(e).direction === 'rtl')) for (const node of words(e)) {
    for (const { 0: number, index } of node.data.matchAll(/[+]?\d[\d.,:\s\u00a0×/-]*\d\b/g)) {
      const at = i => { const range = document.createRange(); range.setStart(node, i); range.setEnd(node, i + 1); return range.getBoundingClientRect() }
      const [first, end] = [at(index), at(index + number.length - 1)]
      if (first.width && Math.abs(first.top - end.top) < 3 && first.left > end.left) wrong('a number that is turned around', e, number)
    }
  }

  // ---- Movement
  for (const { effect, playState } of document.getAnimations()) if (playState === 'running') wrong('movement', effect.target)
  return found
}
const NAMELESS = 'a control without a name'
const SPOKEN = ['button', 'link', 'textbox', 'searchbox', 'checkbox', 'radio', 'tab', 'combobox', 'slider', 'spinbutton', 'image', 'dialog', 'menuitem', 'grid', 'tablist', 'radiogroup', 'complementary', 'option']

/** What a screen reader finds: { role, name } for everything that has a role in the page. */
async function heard(page) {
  const { nodes } = await page.tell('Accessibility.getFullAXTree')
  return nodes.filter(({ ignored }) => !ignored).map(({ role, name, backendDOMNodeId: node }) => ({ role: role?.value, name: (name?.value ?? '').replace(/\s+/g, ' ').trim(), node }))
}
async function problems(page, least) {
  const found = await page.run(`(${look})(${least})`), nameless = (await heard(page)).filter(({ role, name }) => SPOKEN.includes(role) && !name)
  for (const { role, node } of nameless) {
    const { object } = await page.tell('DOM.resolveNode', { backendNodeId: node })
    const { result } = await page.tell('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: 'function () { return this.outerHTML.slice(0, 120) }', returnByValue: true })
    found.push(`${NAMELESS}: ${role} ${result.value}`)
  }
  return found
}

/** One mistake against each rule, to see that each of them is found. */
const MISTAKES = {
  'pale letters': '<p style="color:#aaa;background:#fff">pale</p>',
  'a field without an edge': '<input class="input" aria-label="field" style="border:1px solid #eee;background:#fff;color:#000;height:44px">',
  'text that is cut off': '<p style="width:40px;overflow:hidden;white-space:nowrap;background:#fff;color:#000">a long text without an end</p>',
  'a small press area': '<button style="width:20px;height:20px;background:#fff;color:#000">x</button>',
  'two controls on each other': '<div><button style="width:90px;height:50px;background:#fff;color:#000">one</button><button style="width:90px;height:50px;margin-left:-30px;background:#fff;color:#000">two</button></div>',
  'an id twice': '<i id="desk"></i>',
  'a heading out of order': '<h4 style="background:#fff;color:#000">four</h4>',
  'a number that is turned around': '<p dir="rtl" lang="ar" style="background:#fff;color:#000">الجوال +966 00 123 4518 اتصل</p>',
  movement: '<p id="moving" style="background:#fff;color:#000">moving</p>',
  [NAMELESS]: '<button style="width:50px;height:50px;background:#fff"></button>',
}

const asked = process.argv.slice(2).map(Number), sizes = SIZES.filter(([w]) => !asked.length || asked.includes(w)), found = new Map()
let count = 0
await onStage(async ({ open }) => {
  // ---- What everybody finds at first: two invented people. Then somebody real beside them, the download with all three, and nobody at all
  const run = async lang => {
    for (const [w, h] of sizes) {
      const page = await open({ lang, w, h, mobile: w < 700, scale: 1 })
      const note = async view => {
        await page.run('new Promise(done => setTimeout(done, 150))')
        count++
        const [wide, room] = await page.run('[document.documentElement.scrollWidth, document.documentElement.clientWidth]')
        for (const one of [...(wide > room ? [`wider than the window: ${wide} px`] : []), ...await problems(page, w < 700 ? 44 : 32)]) {
          found.set(one, [...(found.get(one) ?? []), `${w} ${lang} ${view}`])
        }
      }
      await note('two invented people')
      await page.play(({ store }) => store.change({ people: [...store.doc.people, { id: 'p900', nameEn: 'Sara Al-Own', nameAr: 'سارة العون' }] }))
      await note('somebody real beside them')
      await page.play(({ desk }) => desk.handOut())
      await page.until(`document.querySelector('[data-key=samples-gone-too]')`)
      await note('the download with all three')
      await page.play(({ store }) => { store.show({ tab: 'all', place: 'list' }); store.change({ people: [], office: {}, sample: false }) })
      await note('nobody')
      await page.close()
    }
  }
  await Promise.all(['en', 'ar'].map(run))
}, { two: true })
await onStage(async ({ open }) => {
  // ---- Every state, in every width
  const run = async lang => {
    for (const [w, h] of sizes) {
      const page = await open({ lang, w, h, mobile: w < 700, scale: 1 })
      await everyView(page, async view => {
        count++
        const [wide, room] = await page.run('[document.documentElement.scrollWidth, document.documentElement.clientWidth]')
        for (const one of [...(wide > room ? [`wider than the window: ${wide} px`] : []), ...await problems(page, w < 700 ? 44 : 32)]) {
          found.set(one, [...(found.get(one) ?? []), `${w} ${lang} ${view}`])
        }
      })
      await page.close()
    }
  }
  await Promise.all(['en', 'ar'].map(run))

  // ---- The page for the colleagues: the names, and the page of one of them
  const office = await open(), saving = office.file()
  await office.play(({ desk }) => desk.handOut())
  await office.click(`document.querySelector('[data-key=see]')`)
  const { name, data } = await saving, at = await putFile(name, data)
  for (const lang of ['en', 'ar']) for (const [w, h] of sizes) {
    const page = await open({ lang, w, h, mobile: w < 700, scale: 1, at, ready: `document.querySelector('.names')` })
    const note = async where => {
      count++
      for (const one of await problems(page, w < 700 ? 44 : 32)) found.set(one, [...(found.get(one) ?? []), `${w} ${lang} ${where}`])
    }
    await note('the names on the staff page')
    await page.click(`document.querySelector('.names li button')`)
    await page.until(`document.querySelector('.greeting img')?.naturalWidth`)
    await note('one person on the staff page')
    await page.close()
  }
  for (const [what, where] of found) console.log(`${what}\n    ${where.length} times, first in ${where[0]}`)
  console.log(`${count} views, ${found.size} different problems`)

  // ---- What a screen reader says in the main states
  for (const lang of ['en', 'ar']) {
    const t = TEXTS[lang], page = await open({ lang }), huda = lang === 'en' ? 'Huda Al-Warraq' : 'هدى الوراق'
    const says = async (state, view, ...lines) => {
      await page.play(({ store }, view) => { store.show({ tab: 'all', place: 'list' }); store.show(view) }, view)
      await page.run(`new Promise(done => setTimeout(done, 150))`)
      const there = (await heard(page)).map(({ role, name }) => `${role} ${name}`)
      for (const line of lines) {
        const isIt = one => (line.endsWith('…') ? one.startsWith(line.slice(0, -1)) : one === line), role = line.split(' ')[0]
        assert.ok(there.some(isIt), `${state}: nobody hears “${line}”, only ${there.filter(one => one.startsWith(role)).join(' | ')}`)
      }
    }
    await says('the list', {}, `complementary ${t.listName}`, `grid ${t.listName}`, `main ${t.deskName}`, `tablist ${t.deskName}`, `tab ${t.tabs.card}`, `link ${t.skip}`)
    await says('the pieces', {}, `image ${t.pictureOf.front(huda)}`, `image ${t.pictureOf.back}`, `button ${t.copySignature}`)
    await page.play(({ frame }) => frame.nextProblem())
    assert.ok((await heard(page)).some(({ role, name }) => role === 'button' && name === t.box.choose), 'the box says what can be done')
    await says('a slip', { tab: 'card' }, `complementary ${t.slips.card.h}`, `button ${t.slips.part.change(partName('nameEn', lang, true))}`, `group ${t.slips.card.shown}`)
    await says('a greeting', { tab: 'greeting' }, `complementary ${t.slips.greeting.h}`, `radio ${t.slips.greeting.looks.scene}…`)
    await says('the download', { sheet: 'handout' }, `heading ${t.sheets.handout.h}`, `button ${t.sheets.handout.go}…`, `region ${t.sheets.handout.cards.h}`, `checkbox ${t.sheets.handout.cards.f}`)
    await says('a small window', { sheet: 'privacy' }, `dialog ${t.sheets.privacy.h}…`)
    await page.close()
  }

  // ---- And every rule finds its mistake
  const page = await open(), before = (await problems(page, 44)).map(line => line.split(': ')[0])
  await page.run(`document.querySelector('.paper').insertAdjacentHTML('beforeend', ${JSON.stringify(Object.values(MISTAKES).join(''))})
    document.querySelector('#moving').animate([{ translate: 0 }, { translate: '9px' }], { duration: 9000, iterations: Infinity }), 1`)
  const after = (await problems(page, 44)).map(line => line.split(': ')[0]), times = (list, rule) => list.filter(one => one === rule).length
  assert.deepEqual(Object.keys(MISTAKES).filter(rule => times(after, rule) <= times(before, rule)), [], 'these rules find nothing')
})
assert.equal(found.size, 0, 'the problems above')
console.log('Nothing in the way of anybody, and a mistake against each rule was found.')
