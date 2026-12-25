// Opens the proof page for the tests of the library: the sample office, all looks, and the fonts of the project.
// The font files stand in the style sheet itself, so no test needs a server or the network.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { proofPage } from '../../tools/build.mjs'

const FONTS = new URL('../../fonts/', import.meta.url), FILE = /url\(([\w-]+\.woff2)\)/g

async function fontRules() {
  const rules = await readFile(new URL('fonts.css', FONTS), 'utf8'), files = new Map()
  for (const [, name] of rules.matchAll(FILE)) files.set(name, (await readFile(new URL(name, FONTS))).toString('base64'))
  assert.ok(files.size >= 8, `only ${files.size} font files in fonts.css`)
  return rules.replace(FILE, (_, name) => `url(data:font/woff2;base64,${files.get(name)})`)
}

/** A page with window.proof, see proof.ts. how: for browser.page(). sample: what the check says about the list of the sample office. */
export async function openProof(browser, how) {
  const page = await browser.page(await proofPage(), how)
  await page.run(`proof.useFonts(${JSON.stringify(await fontRules())})`)
  return { page, sample: await page.run('proof.start()') }
}

/** Fails when a page has asked for anything that does not lie on this computer. */
export const askedNobody = page => assert.deepEqual(page.asked.filter(address => !/^(file|data|blob):/.test(address)), [], 'the page has asked somebody else for something')
