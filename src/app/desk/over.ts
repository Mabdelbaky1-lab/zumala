// What lies over a painted piece: the circle around a mistake, and the line along which a card is cut.
import { circleOn, frameOf, type Box, type Page, type Problem } from '../../lib/index.ts'
import { circle, h, type Ringed } from '../dom.ts'

/** Where a part lies on the piece. scale: how many CSS pixels a unit of the page has. A picture has a left side in every language. */
export const place = ({ x, y, w, h }: Box, scale: number): string =>
  `left: ${x * scale}px; top: ${y * scale}px; width: ${w * scale}px; height: ${h * scale}px`

const AROUND: Record<string, Ringed> = { photo: 'photo', name: 'name', mobile: 'phone', phone: 'phone', email: 'mail' }

/** The mistakes of this person that this piece shows, each with its circle. Questions get none, because nobody knows yet. */
export function ringsOn(page: Page, scale: number, problems: readonly Problem[], person: string): HTMLElement[] {
  const ids = new Set(problems.flatMap(problem => {
    if (!problem.sure || (problem.person !== person && !problem.others?.includes(person))) return []
    // Where one language of a name is missing, the other one gets the circle. A band is as long as the piece, so a missing photo gets none.
    const other = problem.field.startsWith('name') ? page.items.find(item => /^(name|first)/.test(item.id))?.id : undefined
    const id = circleOn(page, problem) ?? other
    return id && !/^(band|strip)$/.test(id) ? [id] : []
  }))
  return [...ids].flatMap(id => {
    const frame = frameOf(page, id)
    if (!frame) return []
    const spot = h('span', { class: 'd-spot', style: place(frame, scale) })
    circle(spot, AROUND[id.replace(/(Ar|En)$/, '')] ?? 'small', person)
    return [spot]
  })
}

type Values = Record<string, string | number>
/** A drawing of our own, made element by element. */
export function svg<Tag extends keyof SVGElementTagNameMap>(tag: Tag, given: Values, ...inside: SVGElement[]): SVGElementTagNameMap[Tag] {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(given)) element.setAttribute(name, String(value))
  element.append(...inside)
  return element
}

/** Where the print shop cuts, with the round corners of the card. mm: CSS pixels of a millimetre, edge: what lies outside of the line. */
export const cutLine = ({ w, h }: Page, mm: number, edge: number): SVGSVGElement =>
  svg('svg', {
    class: 'd-cut', viewBox: `${-edge} ${-edge} ${w + 2 * edge} ${h + 2 * edge}`, width: (w + 2 * edge) * mm, 'aria-hidden': 'true',
  }, svg('rect', { width: w, height: h, rx: 3.2 }))
