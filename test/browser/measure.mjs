// How long the files take, how big they are, how much memory the page needs and how long it does not answer at a stretch, for
// 30 and for 200 people with photos.
//   node test/browser/measure.mjs [people …]
//   SLOWER=4 node test/browser/measure.mjs …   with the processor slowed down four times, about like a phone
import { execFileSync } from 'node:child_process'
import { chrome } from '../../tools/chrome.mjs'
import { openProof } from './open.mjs'

const FILES = {
  none: 'layout and all checks',
  picture: 'one greeting as a picture',
  everyone: 'page for everyone',
  greetings: 'greetings, 2 each (ZIP)',
  cards: 'cards for the print shop (PDF)',
  web: 'pictures for the web folder',
  folders: 'folder for each person (ZIP)',
  project: 'project file, saved and opened',
  package: 'everything in one ZIP',
}
const counts = process.argv.slice(2).map(Number)
const seconds = (ms, digits) => (ms / 1000).toFixed(digits)
/** The sample, as the page shows it first: with its fonts, pictures and all checks. */
const START = `(async () => {
  const start = performance.now()
  await proof.start()
  return { start, sample: performance.now() - start }
})()`
/** A clock that ticks all the time. Its longest pause is how long the page did not answer. */
const CLOCK = `(() => {
  let last = performance.now()
  silence = 0
  setInterval(() => {
    const now = performance.now()
    silence = Math.max(silence, now - last)
    last = now
  }, 5)
})()`

for (const count of counts.length ? counts : [30, 200]) {
  const browser = await chrome()
  try {
    const { page } = await openProof(browser)
    // Only the biggest one is ours
    const memory = () => {
      try {
        return Math.max(...browser.renderers().map(pid => Number(execFileSync('ps', ['-o', 'rss=', '-p', pid])) / 1024))
      } catch { return 0 }
    }
    const { start, sample } = await page.run(START)
    await page.run(`proof.measure(${count}, 'none')`)
    if (process.env.SLOWER) await page.tell('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOWER) })
    await page.run(CLOCK)
    const loaded = await page.run('performance.now()') - start
    console.log(`\n${count} people: the sample is ready after ${seconds(sample, 1)} s, ${count} more photos are loaded after ${
      seconds(loaded, 1)} s, ${Math.round(memory())} MB of memory`)
    for (const [file, name] of Object.entries(FILES)) {
      let most = 0
      const watch = setInterval(() => { most = Math.max(most, memory()) }, 250)
      await page.run('new Promise(done => setTimeout(() => { silence = 0; done() }, 100))')
      const { ms, kilobytes } = await page.run(`proof.measure(${count}, '${file}')`)
      const silence = await page.run('new Promise(done => setTimeout(() => done(silence), 50))')
      clearInterval(watch)
      const size = kilobytes > 1024 ? `${(kilobytes / 1024).toFixed(1)} MB` : `${kilobytes} KB`
      console.log([
        `  ${name.padEnd(32)} ${seconds(ms, 2).padStart(7)} s ${(file === 'none' ? '' : size).padStart(9)}`,
        `no answer for ${String(Math.round(silence)).padStart(3)} ms at most`,
        most ? `memory up to ${Math.round(Math.max(most, memory()))} MB` : '',
      ].join('   '))
    }
    if (page.log.length) console.log(page.log)
  } finally { await browser.close() }
}
