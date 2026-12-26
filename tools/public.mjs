// Draws the pictures in public/ from the sign in icon.svg and from the real pieces of the sample office.
//   node tools/public.mjs
import { readFile, writeFile } from 'node:fs/promises'
import { openProof } from '../test/browser/open.mjs'
import { chrome } from './chrome.mjs'

const PUBLIC = new URL('../public/', import.meta.url), MOST = 400 * 1024 // some chats show no larger picture
const icon = await readFile(new URL('icon.svg', PUBLIC), 'utf8'), addressOf = svg => `data:image/svg+xml;base64,${btoa(svg)}`
/** Android cuts this one into a shape of its own: the ground reaches every corner, and the sign stays away from the edge. */
const whole = icon.replace(/ rx="\d+"/, '').replace('translate(6.4 5.4) scale(.95)', 'translate(9.4 8.5) scale(.74)')

const browser = await chrome()
try {
  for (const [name, svg, size] of [['icon-192', icon, 192], ['icon-512', icon, 512], ['icon-whole-512', whole, 512]]) {
    const page = await browser.page('about:blank', { w: size, h: size })
    await page.tell('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
    await page.run(`document.body.style.margin = 0
      document.body.innerHTML = '<img width="${size}" height="${size}" style="display:block" src="${addressOf(svg)}">'
      document.images[0].decode().then(() => 1)`)
    await writeFile(new URL(`${name}.png`, PUBLIC), await page.photo())
    await page.close()
  }
  const { page } = await openProof(browser, { w: 1280, h: 640 })
  await page.run(`proof.social(${JSON.stringify(addressOf(icon))}).then(made => { document.body.innerHTML = made })`)
  await page.run(`Promise.all([...document.images].map(image => image.decode())).then(() => document.fonts.ready).then(() => 1)`)
  const picture = await page.photo()
  if (picture.length > MOST) throw new Error(`social.png has ${picture.length} bytes, and ${MOST} are the most`)
  await writeFile(new URL('social.png', PUBLIC), picture)
  console.log(`social.png, ${Math.round(picture.length / 1024)} KB, and three icons`)
} finally { await browser.close() }
