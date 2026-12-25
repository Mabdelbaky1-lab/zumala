// Writes the files of this folder again. README.md says what each of them is for.
//   node test/files/make.mjs      needs Chrome, for the photos and the logos
import { mkdir, writeFile } from 'node:fs/promises'
import { mock } from 'node:test'
import { chrome } from '../../tools/chrome.mjs'
import { portrait } from '../../src/lib/portrait.ts'
import { openProof } from '../browser/open.mjs'
import { lists } from './lists.ts'

/**
 * Whose photo it is, as a place in the list of the sample, and how people name such files. Nobody can tell whose IMG_4471 is,
 * two are of Waleed, and none is of Rowena.
 */
const PHOTOS = {
  'waleed.jpg': 1,
  'waleed (1).jpg': 1,
  '0102.jpg': 2,
  '0103.jpg': 3,
  'reem.jpg': 4,
  '0105.jpg': 5,
  '0106.jpg': 6,
  'yousef.jpg': 8,
  '0109.jpg': 9,
  '0110.jpg': 10,
  'jaison.jpg': 11,
  '0112.jpg': 12,
  'ندى الكحال.jpg': 13,
  'Salman Al-Qattan.jpg': 14,
  '0115 Hamdi.JPG': 15,
  'Al-Sabbagh Dana.jpeg': 16,
  'IMG_0117 (2).jpg': 17,
  'fahad.jpg': 18,
  'بدر الطحان.jpg': 19,
  '120.jpg': 20,
  '0121.jpg': 21,
  '0122.jpg': 22,
  '0123.jpg': 23,
  '0124.jpg': 24,
  '0125.jpg': 25,
  '0126.jpg': 26,
  '0127.jpg': 27,
  'IMG_4471.jpg': 28,
  '0129.jpg': 29,
  '0130.jpg': 30,
}
/** The sample has no photo of Rowena. This is the one that she sends when somebody asks her. */
const ROWENA = portrait({ kind: 'long', skin: 2, wear: '#7a3f4b', shirt: '#f4ead8', hair: '#1a1310' })

const TEAL = '#0f5c5a', SUN = '#e08a2c', WHITE = '#ffffff', BLACK = '#000000'
const svg = (w, h, inside) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inside}</svg>`
/** A sun above two dunes. */
const sign = (dune, sun) => `<circle cx="130" cy="44" r="26" fill="${sun}"/>`
  + `<path d="M0 130C40 60 70 60 104 104C128 72 156 74 200 130Z" fill="${dune}"/>`
  + `<path d="M0 146H200" stroke="${dune}" stroke-width="10"/>`
/** The name of a company that does not exist: RUKN. */
const LETTERS = [
  'M230 126V46H258A20 20 0 0 1 258 86H230M256 86L282 126', 'M306 46V98A26 26 0 0 0 358 98V46',
  'M388 46V126M436 46L390 92M404 78L440 126', 'M466 126V46L514 126V46',
].join('')
const NAME = `<path d="${LETTERS}" fill="none" stroke="${TEAL}" stroke-width="13" stroke-linejoin="round"/>`
const WALL = '<defs><linearGradient id="w" x2="1" y2="1"><stop stop-color="#cbbfae"/><stop offset=".5" stop-color="#a08f7b"/>'
  + '<stop offset="1" stop-color="#5f5548"/></linearGradient></defs><rect width="900" height="600" fill="url(#w)"/>'
const placed = (transform, inside, more = '') => `<g transform="${transform}"${more}>${inside}</g>`
/** What Illustrator puts around a drawing: its own names, and an element that only Illustrator reads. */
const ILLUSTRATORS = [
  'Extensibility', 'AdobeIllustrator', 'Graphs', 'Variables', 'ImageReplacement', 'SaveForWeb', 'GenericCustomNamespace',
  'AdobeSVGViewerExtensions', 'XPath', 'Flows', 'Workspace', 'Dictionary',
]
const PAPER = 'x="0px" y="0px" width="200px" height="152px" viewBox="0 0 200 152" enable-background="new 0 0 200 152"'
const fromIllustrator = inside => `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [
${ILLUSTRATORS.map((name, i) => `\t<!ENTITY ns_${i} "http://ns.adobe.com/${name}/1.0/">`).join('\n')}
]>
<svg version="1.1" xmlns:i="&ns_1;" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${PAPER} xml:space="preserve">
<switch>
	<foreignObject requiredExtensions="&ns_1;" x="0" y="0" width="1" height="1">
		<i:pgfRef xlink:href="#pgf"></i:pgfRef>
	</foreignObject>
	<g i:extraneous="self">${inside}</g>
</switch>
<i:pgf id="pgf"></i:pgf>
</svg>
`
const LOGOS = {
  'two-colours.svg': svg(200, 152, sign(TEAL, SUN)),
  'from-illustrator.svg': fromIllustrator(sign(TEAL, SUN)),
  'with-name.svg': svg(530, 152, sign(TEAL, SUN) + NAME),
  'white-box.jpg': svg(900, 700, [
    '<rect width="900" height="700" fill="#fff"/>',
    placed('translate(250 200) scale(2)', sign(TEAL, SUN)),
  ].join('')),
  'white.png': svg(600, 456, placed('scale(3)', sign(WHITE, WHITE))),
  'on-a-square.png': svg(600, 600, [
    `<rect width="600" height="600" fill="${TEAL}"/>`,
    placed('translate(100 150) scale(2)', sign(WHITE, WHITE)),
  ].join('')),
  // With its shadow on the wall
  'photo-of-a-sign.jpg': svg(900, 600, [
    WALL,
    placed('translate(262 148) rotate(-6) scale(2)', sign(BLACK, BLACK), ' opacity=".35"'),
    placed('translate(250 136) rotate(-6) scale(2)', sign(TEAL, SUN)),
  ].join('')),
}

const at = name => new URL(encodeURIComponent(name).replaceAll('%2F', '/'), import.meta.url)
const write = (name, base64) => writeFile(at(name), Buffer.from(base64, 'base64'))
// Every Excel file holds the day it was written. On the same day it is the same file again
mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 24, 9) })
for (const [name, bytes] of await lists()) await writeFile(at(name), bytes)
for (const folder of ['photos', 'logos']) await mkdir(at(folder), { recursive: true })
const browser = await chrome()
try {
  const { page } = await openProof(browser)
  for (const [name, place] of Object.entries(PHOTOS)) await write(`photos/${name}`, await page.run(`proof.photoFile('p${place}', 500)`))
  await write('rowena.jpg', await page.run(`proof.pictureFile(${JSON.stringify(ROWENA)}, 'image/jpeg')`))
  for (const [name, drawing] of Object.entries(LOGOS)) {
    const type = name.endsWith('.png') ? 'png' : 'jpeg'
    if (name.endsWith('.svg')) await writeFile(at(`logos/${name}`), drawing)
    else await write(`logos/${name}`, await page.run(`proof.pictureFile(${JSON.stringify(drawing)}, 'image/${type}')`))
  }
} finally { await browser.close() }
