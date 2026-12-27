// How fast the finished page is on this computer, against the limits that the specification sets. Every time is the best of three, because
// other programs work here too. The machines of GitHub are as fast as they like, so this check does not run there.
//   node test/whole/speed.mjs
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { onStage } from '../browser/stage.mjs'

const KB = 1024, table = []
const note = (what, value, most, unit) => {
  table.push({ what, value, most, unit })
  console.log(`${value <= most ? ' ' : '!'} ${what.padEnd(66)} ${value.toLocaleString('en').padStart(8)} ${unit}, at most ${most.toLocaleString('en')}`)
}
const best = async (times, measure) => {
  let least = Infinity
  for (let i = 0; i < times; i++) least = Math.min(least, await measure(i))
  return Math.round(least)
}
/** Notes when the first screen is complete: the list, the pieces of the first person, all four fonts. Not in the preview of the signature. */
const FIRST = `if (self === top) (function look() {
  const isThere = document.querySelectorAll('.f-row').length > 5 && document.querySelectorAll('.desk canvas').length >= 4
  if (isThere && document.fonts.status === 'loaded' && [...document.fonts].filter(({ status }) => status === 'loaded').length >= 4) complete = performance.now()
  else requestAnimationFrame(look)
})()\n`
/** Does something, and gives the time until the next picture stands on the screen. */
const until = act => `new Promise(done => {
  const from = performance.now()
  ;(() => { ${act} })()
  requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => done(performance.now() - from); port2.postMessage(0) })
})`
const click = key => `document.querySelector('[data-key="${key}"]').click()`
/** The longest time in which the page did not answer. */
const WATCH = `(() => { let last = performance.now(); silence = 0; setInterval(() => { const now = performance.now(); silence = Math.max(silence, now - last); last = now }, 5) })(), 1`
const silence = async (page, act) => {
  await page.run('new Promise(done => setTimeout(() => { silence = 0; done() }, 300))')
  await act()
  return page.run('new Promise(done => setTimeout(() => done(silence), 60))')
}
const crowd = (page, n) => page.play(({ store }, n) => {
  const some = store.doc.people
  store.change({ people: Array.from({ length: n }, (_, i) => ({ ...some[i % some.length], id: `p${i + 1}`, number: String(1000 + i), mobile: `0522000${String(i).padStart(3, '0')}` })) })
}, n)
const LIST = ['Name\tName in Arabic\tJob title\tMobile\tE-mail\tStaff number', ...Array.from({ length: 200 }, (_, i) =>
  `Huda Al-Warraq ${String.fromCharCode(65 + (i % 26))}\tهدى الوراق\tAccountant\t0522000${String(i).padStart(3, '0')}\thuda${i}@example.com\t${1000 + i}`)].join('\n')

await onStage(async ({ open, files, server }) => {
  // ---- What the first visit brings
  const page = await open({ first: FIRST })
  await page.until('window.complete')
  const asked = page.asked.filter(url => url.startsWith(server.address)).map(url => url.slice(server.address.length) || 'index.html')
  const fonts = [...new Set(asked.filter(name => name.endsWith('.woff2')))], first = [...new Set(asked)].filter(name => files.has(name) && !name.startsWith('staff.'))
  note(`${fonts.length} fonts at the first visit`, fonts.reduce((sum, name) => sum + files.get(name).length, 0), 111412, 'bytes')
  note(`${first.length} files at the first visit, compressed`, Math.round(first.reduce((sum, name) => sum + gzipSync(files.get(name)).length, 0) / KB), 420, 'KB')
  for (const [rate, most, how] of [[1, 1500, ''], [4, 4000, ', processor four times slower']]) {
    await page.tell('Emulation.setCPUThrottlingRate', { rate })
    await page.tell('Network.setBypassServiceWorker', { bypass: true })
    note(`First screen complete${how}`, await best(3, async () => {
      await page.tell('Network.clearBrowserCache')
      await page.reload()
      await page.until('window.complete', 30)
      return page.run('complete')
    }), most, 'ms')
  }
  await page.tell('Emulation.setCPUThrottlingRate', { rate: 1 })

  // ---- What somebody feels under the finger
  note('A click on a person, until all pieces show them', await best(3, i => page.run(until(click(`row-p${3 + i}`)))), 100, 'ms')
  await page.play(({ store }) => store.show({ slip: 'look' }))
  note('Another colour, until the pieces follow', await best(3, i => page.run(until(click(['colour-#1d6b57', 'colour-#1c50a8', 'colour-#1d6b57'][i])))), 100, 'ms')
  const letter = `const field = document.activeElement; field.value += 'a'; field.dispatchEvent(new Event('input', { bubbles: true }))`
  await page.run(`document.querySelector('[data-key=officeEn]').focus()`)
  note('A letter in the name of the company', await best(3, () => page.run(until(letter))), 50, 'ms')

  // ---- Two hundred and five hundred people
  await page.play(({ store }) => store.show({ tab: 'all', place: 'list' }))
  await crowd(page, 200)
  await page.play(({ frame }) => frame.openPerson('p150'))
  await page.run(`document.querySelector('[data-key=form-titleEn]').focus()`)
  note('A letter in the details of one of 200', await best(3, () => page.run(until(letter))), 50, 'ms')
  await page.key('Escape')
  note('A list of 200 pasted, until the columns show', await best(3, async () => {
    const time = await page.run(`new Promise(done => {
      const data = new DataTransfer(), from = performance.now()
      data.setData('text/plain', ${JSON.stringify(LIST)})
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
      ;(function look() { document.querySelector('.f-table') ? done(performance.now() - from) : requestAnimationFrame(look) })()
    })`)
    await page.play(({ store }) => store.show({ paper: 'list' }))
    return time
  }), 1000, 'ms')
  await crowd(page, 500)
  await page.run('new Promise(done => setTimeout(done, 1500))')
  note('The longest frame while 500 people are scrolled', await best(3, () => page.run(`(async () => {
    const rows = document.querySelector('.f-rows'), frame = () => new Promise(requestAnimationFrame)
    rows.scrollTop = 0
    let last = await frame(), most = 0
    for (let i = 0; i < 60; i++) { rows.scrollTop += 240; const now = await frame(); most = Math.max(most, now - last); last = now }
    return most
  })()`)), 50, 'ms')
  await page.close()

  // ---- All files
  for (const [people, folders, most] of [[30, true, 10], [200, false, 20], [200, true, 60]]) {
    const office = await open()
    if (people !== 30) await crowd(office, people)
    await office.run(WATCH)
    const opening = await silence(office, async () => {
      await office.play(({ desk }) => desk.handOut())
      await office.until(`document.querySelectorAll('.d-size').length > 4`, 30) // how large everything will be is made out behind it
    })
    note(`The sheet for ${people} opens, and the page did not answer for`, Math.round(opening), 100, 'ms')
    if (folders) await office.click(`document.querySelector('[data-key=give-folders]')`)
    await office.run('new Promise(done => setTimeout(done, 800))')
    let took = 0
    const still = await silence(office, async () => {
      const file = office.file(), from = performance.now()
      await office.click(`document.querySelector('[data-key=go]')`)
      await file
      took = (performance.now() - from) / 1000
    })
    const what = `All files for ${people}${folders ? ', a folder for each' : ''}`
    note(what, Number(took.toFixed(1)), most, 's')
    note(`    the page did not answer for`, Math.round(still), 100, 'ms')
    await office.close()
  }
})
assert.deepEqual(table.filter(({ value, most }) => value > most).map(({ what }) => what), [], 'slower than the limits')
console.log('Within all limits on this computer. The photos of 200 people are those of the 30 again.')
