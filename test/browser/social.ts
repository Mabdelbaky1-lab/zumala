// The picture that a chat or a network shows beside a link to Zumala. It is made of the real pieces, so it cannot promise more than
// there is.
import { dataAddress, pngOf } from '../../src/lib/browser.ts'
import { palette, threads } from '../../src/lib/colour.ts'
import { pagesOf } from '../../src/lib/handover.ts'
import { html, type Html } from '../../src/lib/html.ts'
import { designsOf, START } from '../../src/lib/settings.ts'
import { weave } from '../../src/lib/weave.ts'
import { DAY, here, jobFor, OFFICE, person } from './office.ts'

const W = 1280, BAND = 128

/** Gives the whole picture as HTML. sign: the sign of Zumala as an address. */
export async function social(sign: string): Promise<string> {
  const huda = person('p2'), pages = pagesOf(huda, jobFor([huda], designsOf(START, OFFICE, here.people, DAY)))
  const piece = async (kind: string, width: number, tilt: number): Promise<Html> => {
    const { page } = pages.find(({ design }) => design.kind === kind)!
    const src = await dataAddress(new Blob([await pngOf(page, here.pictures, { scale: (2 * width) / page.w, bleed: 0 }) as BlobPart]))
    return html`<img src="${src.replace('data:application/octet-stream', 'data:image/png')}" alt="" class="${kind}"
      style="width:${width}px;transform:rotate(${tilt}deg)">`
  }
  const band = weave('هدى', { x: 0, y: 0, w: W, h: BAND }, threads(palette(START.colour)))
    .map(({ d, fill = 'none' }) => html`<path d="${d}" fill="${fill}"/>`)
  return html`<style>
    .social { position: relative; width: ${W}px; height: 640px; overflow: hidden; background: #265c4c; color: #f1f8f4 }
    .social p { margin: 0; font: 400 25px/1.4 'Readex Pro' }
    .social .name { display: flex; align-items: center; gap: 14px; position: absolute; top: 30px; left: 56px; font: 700 34px/1 Alyamama }
    .social .big { display: flex; justify-content: space-between; align-items: center }
    .social .big { position: absolute; top: 96px; left: 56px; right: 56px }
    .social .big b { font: 700 74px/1.35 Alyamama; letter-spacing: -.01em }
    .social .big b[lang=ar] { font-size: 80px; letter-spacing: 0 }
    .social svg { position: absolute; top: 224px; left: 0; display: block; filter: drop-shadow(0 8px 14px rgba(4, 22, 16, .4)) }
    .social .from { display: flex; justify-content: space-between; position: absolute; top: 372px; left: 56px; right: 56px; color: #c4dfd4 }
    .social img { position: absolute; border-radius: 8px; box-shadow: 0 14px 34px rgba(4, 22, 16, .5) }
    .social .sign { position: static; width: 46px; box-shadow: none }
    .social .signature { left: 56px; top: 452px; box-sizing: content-box; padding: 20px 22px; background: #fff }
    .social .card { left: 590px; top: 436px; border-radius: 16px }
    .social .greeting { left: 900px; top: 436px }
  </style>
  <div class="social">
    <div class="name"><img src="${sign}" alt="" class="sign">Zumala <span lang="ar">زملاء</span></div>
    <div class="big"><b>Your name, woven</b><b lang="ar" dir="rtl">اسمك بالسدو</b></div>
    <svg width="${W}" height="${BAND}" viewBox="0 0 ${W} ${BAND}">${band}</svg>
    <div class="from"><p>Inspired by Sadu weaving</p><p lang="ar" dir="rtl">مستوحاة من السدو</p></div>
    ${await piece('signature', 440, -1.5)}${await piece('card', 236, 2)}${await piece('greeting', 324, -2)}
  </div>`.text
}
