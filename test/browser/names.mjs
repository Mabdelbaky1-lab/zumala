// Tries 200 invented names in every look, with the real fonts: in Arabic, in English and in both, with and without a photo, the
// greetings on all five days. What counts is the ink of the letters: nothing is cut off, nothing comes too near the edge, no
// two parts touch, and every name is easy to read or known to be too long.
//   node test/browser/names.mjs
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chrome } from '../../tools/chrome.mjs'
import { askedNobody, openProof } from './open.mjs'

/**
 * Where both languages share the narrow card, these do not fit in letters that are easy to read. The page says so and offers a
 * shorter form. Everywhere else all 200 fit. In the other format of a card there may never be more than in its own.
 */
const TOO_LONG = {
  'card weave front both, photo': ['Mohammed bin Abdulaziz Al-Nahhas'],
  'card weave wide front both, photo': ['Mohammed bin Abdulaziz Al-Nahhas'],
  'card weave front both': [
    'Bandar Ibrahim Abdulrahman Al-Qattan', 'Mohammed bin Abdulrahman Al-Qattan', 'Sarah Sultan Abdulrahman Al-Dabbagh',
    'Afnan Khalid Mohammed Al-Sharabati', 'Abdulrahman Abdulrahman Al-Sarhan', 'Bandar Abdulaziz Abdulrahman Al-Khayyat',
    'Muneerah Abdulrahman Al-Dabbagh',
  ],
}
/**
 * On the same card these are broken after "bin", because every other break asks for letters that are hard to read. No other
 * line of the 200 names, their job titles or the words around them ends with «بن», «آل», «في» or «مع».
 */
const TORN = {
  'card weave front both': [
    'Mohammed bin Mohammed Al-Nahhas', 'Mohammed bin Abdullah Al-Sharabati', 'Mohammed bin Abdulrahman Al-Qattan',
    'Mohammed bin Abdulaziz Al-Nahhas',
  ],
}
/** The longest name of the sample asks for more. It is too long on these looks, and on none of the others. */
const NO_ROOM = /^card (weave|axis|axis upright) front both|^card weave wide front both, photo$|^card weave front ar$|^card axis front ar, photo$|^greeting .* both.*, photo$/

const begin = Date.now(), browser = await chrome()
try {
  const { page } = await openProof(browser), rows = new Map(), long = {}, broken = {}, wrong = []
  const names = await readFile(new URL('../files/names-200.txt', import.meta.url), 'utf8')
  const count = await page.run(`proof.readNames(${JSON.stringify(names)})`)
  const looks = await page.run('proof.nameLooks()'), story = await page.run('proof.sampleStory()')
  assert.equal(count, 200)

  for (const [i, look] of looks.entries()) {
    const { tooLong, torn, remarks, unnoticed, endless } = await page.run(`proof.tryNames(${i})`)
    const kind = look.split(/[ ,]/).slice(0, 2).join(' ')
    const row = rows.get(kind) ?? { looks: 0, long: 0 }
    rows.set(kind, { looks: row.looks + 1, long: row.long + tooLong.length })
    if (tooLong.length) long[look] = tooLong
    if (torn.length) broken[look] = torn
    for (const [remark, names] of Object.entries(remarks)) {
      wrong.push(`${look}: ${remark}, ${names.length} times, for example with ${names[0]}`)
    }
    // The test of the test: letters that are far too large are found on every single page, and a name of 39 words is too long
    // wherever a name has a fixed place. A signature gives it more lines.
    if (unnoticed.length) {
      wrong.push(`${look}: letters 2.5 times as large were not noticed, ${unnoticed.length} times, for example with ${unnoticed[0]}`)
    }
    if (endless === look.startsWith('signature')) wrong.push(`${look}: a name of 39 words is ${endless ? '' : 'not '}called too long`)
    // And the page finds the same in the sample: a photo with too few dots, and one name that is too long for some looks.
    const said = [/^card .*photo$/.test(look) && 'p25 photo.small', NO_ROOM.test(look) && 'p29 name.long'].filter(Boolean)
    if (story[look].join() !== said.join()) wrong.push(`${look}: about the sample the page says "${story[look]}" instead of "${said}"`)
  }

  console.log(`${''.padEnd(20)}looks    pages   names too long`)
  for (const [kind, { looks, long }] of rows) {
    const pages = (looks * count).toLocaleString('en')
    console.log(`${kind.padEnd(20)}${String(looks).padStart(5)}${pages.padStart(9)}${String(long).padStart(17)}`)
  }
  for (const [look, names] of Object.entries(long)) console.log(`Too long on ${look}: ${names.join(', ')}`)
  for (const [look, names] of Object.entries(broken)) console.log(`Broken after "bin" on ${look}: ${names.join(', ')}`)
  console.log(`${count} names on ${(count * looks.length).toLocaleString('en')} pages in ${Math.round((Date.now() - begin) / 1000)} s.`)
  if (!wrong.length) console.log('All letters have their room, and every mistake made on purpose was found.')
  assert.deepEqual(wrong, [])
  assert.deepEqual(long, TOO_LONG)
  assert.deepEqual(broken, TORN)
  assert.deepEqual(page.log, [])
  askedNobody(page)
} finally { await browser.close() }
