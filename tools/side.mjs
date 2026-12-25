// Puts a picture of the design and a picture of the page on one sheet, so that both can be looked at together.
//   node tools/side.mjs look/01-first-screen-en.png shot.png                writes shot-beside.png
//   node tools/side.mjs look/01-first-screen-en.png shot.png 0,0,900,600    only this part: x, y, width and height, in its pixels
// Wide pictures stand one above the other, tall ones beside each other. The design always comes first.
import { readFile, writeFile } from 'node:fs/promises'
import { chrome } from './chrome.mjs'

const [design, shot, part] = process.argv.slice(2)
if (!shot) { console.error('node tools/side.mjs <picture of the design> <picture of the page> [x,y,width,height]'); process.exit(1) }

/** Runs in the browser. The second picture may be sharper or less sharp: both are drawn as wide as the first. */
async function onOneSheet(addresses, part) {
  const pictures = await Promise.all(addresses.map(async address => {
    const image = new Image()
    image.src = address
    await image.decode()
    return image
  }))
  const [first] = pictures, [x, y, w, h] = part ?? [0, 0, first.naturalWidth, first.naturalHeight], wide = w > h, gap = 24, label = 36
  const height = part ? h : Math.max(...pictures.map(({ naturalWidth, naturalHeight }) => (naturalHeight * w) / naturalWidth))
  const sheet = document.createElement('canvas'), pen = sheet.getContext('2d')
  sheet.width = wide ? w : 2 * w + gap
  sheet.height = wide ? 2 * (height + label) + gap : height + label
  pen.fillStyle = '#d9d9d9'
  pen.fillRect(0, 0, sheet.width, sheet.height)
  pen.fillStyle = '#000'
  pen.font = '600 24px sans-serif'
  pictures.forEach((picture, i) => {
    const left = wide ? 0 : i * (w + gap), top = wide ? i * (height + label + gap) : 0, k = picture.naturalWidth / first.naturalWidth
    pen.fillText(['design', 'page'][i], left + 8, top + 26)
    pen.drawImage(picture, x * k, y * k, w * k, height * k, left, top + label, w, height)
  })
  return sheet.toDataURL()
}

const addressOf = async file => `data:image/png;base64,${(await readFile(file)).toString('base64')}`
const browser = await chrome(), sheet = shot.replace(/\.png$/, '') + '-beside.png'
try {
  const page = await browser.page('about:blank'), addresses = await Promise.all([design, shot].map(addressOf))
  const picture = await page.run(`(${onOneSheet})(${JSON.stringify(addresses)}, ${JSON.stringify(part?.split(',').map(Number))})`)
  await writeFile(sheet, Buffer.from(picture.split(',')[1], 'base64'))
  console.log(sheet)
} finally {
  await browser.close()
}
