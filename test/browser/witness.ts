// One page twice: as our painters make it, and as the browser sets the same lines by itself, as normal text of a page. That one
// is the witness.
import { dataAddress, draw, pictureForMail, pngOf } from '../../src/lib/browser.ts'
import { cutOf, PRINT_DPI } from '../../src/lib/handover.ts'
import type { Page } from '../../src/lib/page.ts'
import { signatureOf } from '../../src/lib/signature.ts'
import { LTR_OFF, LTR_ON, withoutMarks } from '../../src/lib/text.ts'
import { cases } from './cases.ts'
import { here } from './office.ts'

/** What the picture shows. apart and unmarked are mistakes made on purpose: the comparison has to notice them. */
type Shown = 'everything' | 'no text' | 'apart' | 'unmarked'
/**
 * Arabic letters are joined in a word, except behind some of them. This sign between them takes them apart, as programs do that
 * do not know Arabic.
 */
const takenApart = (text: string): string => text.replace(/[بتثجحخسشصضطظعغفقكلمنهيئ](?=[\u0622-\u064A])/g, '$&\u200C')

const pageOf = (index: number): Page => cases()[index]!.page()
function shownOn(page: Page, shown: Shown): Page {
  if (shown === 'everything') return page
  if (shown === 'no text') return { ...page, items: page.items.filter(({ kind }) => kind !== 'text') }
  const spoil = shown === 'apart' ? takenApart : withoutMarks
  return {
    ...page,
    items: page.items.map(item =>
      (item.kind === 'text' ? { ...item, lines: item.lines.map(line => ({ ...line, text: spoil(line.text) })) } : item)),
  }
}

/** Everything the comparison needs to know about one page. */
export function describe(index: number) {
  const { name, kind } = cases()[index]!, page = pageOf(index)
  return {
    name, kind, unit: page.unit, dpi: PRINT_DPI[kind as keyof typeof PRINT_DPI], w: page.w, h: page.h, bleed: page.bleed,
    lines: page.items.flatMap(item => (item.kind === 'text' ? item.lines.map(line => {
      const { left, right } = here.kit.ink(line.text, item.font, item.weight)
      const out = (from: number, to: number) => from < item.box.x - 0.02 * item.size || to > item.box.x + item.box.w + 0.02 * item.size
      return {
        ...line, size: item.size, ...here.kit.rise(item.font, item.weight),
        // Neither its width nor its ink stays inside
        outside: out(line.x, line.x + line.w) && out(line.x - left * item.size, line.x + line.w + right * item.size),
        joined: takenApart(line.text) !== line.text,
        // A number in groups, inside an Arabic line
        marked: line.dir === 'rtl' && /\u202A\+?\d+\u00A0/.test(line.text),
      }
    }) : [])),
  }
}

/**
 * Every line as normal text, black on white, with <span dir> where the canvas uses marks. It stands on the baseline that the
 * layout names.
 */
export function showWitness(index: number, scale: number): void {
  const page = pageOf(index), body = document.body
  body.replaceChildren()
  Object.assign(body.style, { background: '#fff', position: 'relative' })
  for (const item of page.items) if (item.kind === 'text') for (const line of item.lines) {
    const element = document.createElement('div')
    const foot = Object.assign(document.createElement('span'), { style: 'display:inline-block;width:0;height:0' })
    element.dir = line.dir
    Object.assign(element.style, {
      position: 'absolute', whiteSpace: 'pre', lineHeight: 'normal', left: `${(line.x + page.bleed) * scale}px`, top: '0px',
      font: `${item.weight} ${item.size * scale}px ${item.font}`, letterSpacing: item.spacing ? `${item.spacing}em` : 'normal',
    })
    line.text.split(LTR_ON).forEach((part, i) => {
      const [inside = '', after = ''] = i ? part.split(LTR_OFF) : ['', part]
      if (inside) element.append(Object.assign(document.createElement('span'), { dir: 'ltr', textContent: inside }))
      element.append(after)
    })
    element.append(foot) // a box without a size stands on the baseline, so it tells where that is
    body.append(element)
    element.style.top = `${(line.base + page.bleed) * scale - foot.getBoundingClientRect().bottom}px`
    foot.remove()
  }
}

/** The real signature in a page, once as it is and once with invisible text, so that only the text is left. */
export async function showSignature(index: number, invisible: boolean): Promise<void> {
  const page = pageOf(index), addresses = new Map<string, string>()
  for (const item of page.items) {
    if (item.kind === 'image') addresses.set(cutOf(item), await dataAddress(await pictureForMail(item, here.pictures)))
  }
  const signature = signatureOf(page, item => addresses.get(cutOf(item)))
  if ('clash' in signature) throw new Error(`These two overlap: ${signature.clash}`)
  document.body.innerHTML = `${invisible ? '<style>td, td * { color: transparent !important }</style>' : ''}${signature.html}`
  await Promise.all([...document.images].map(image => image.decode()))
}

export const base64 = async (data: Blob | Uint8Array): Promise<string> =>
  (await dataAddress(new Blob([data as BlobPart]))).split(',')[1] ?? ''
export const picture = async (index: number, how: { scale?: number; dpi?: number }, shown: Shown = 'everything'): Promise<string> =>
  base64(await pngOf(shownOn(pageOf(index), shown), here.pictures, how))
export const pdf = async (index: number): Promise<string> => base64(await cases()[index]!.pdf!())

/** For looking at it: one page on the screen, as large as wanted. */
export function show(index: number, scale: number, bleed?: number): void {
  document.body.style.background = '#8a94a0'
  document.body.replaceChildren(draw(pageOf(index), here.pictures, { scale, ...(bleed !== undefined && { bleed }) }))
}
