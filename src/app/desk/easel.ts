// Paints pages. What is painted stays as long as it is right, because most drawings of the desk show the same pieces again.
import type { Page } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { paint } from '../dom.ts'

const KEPT = 8 // a large piece takes some megabytes, so only those that were on the screen last stay
/** width: of the page in CSS pixels. bleed: as in paint(). */
export type Easel = (page: Page, width: number, name: string, bleed?: number) => HTMLCanvasElement

export function easel({ pictures }: Store): Easel {
  const kept = new Map<Page, { canvas: HTMLCanvasElement; as: string }>()
  return (page, width, name, bleed = 0) => {
    const old = kept.get(page), as = [width, bleed, devicePixelRatio].join()
    const canvas = old?.as === as ? old.canvas : paint(page, pictures, width, name, bleed)
    canvas.setAttribute('aria-label', name)
    kept.delete(page) // and in again at the end, so that the first one is the one that nobody has asked for the longest
    kept.set(page, { canvas, as })
    if (kept.size > KEPT) kept.delete(kept.keys().next().value!)
    return canvas
  }
}
