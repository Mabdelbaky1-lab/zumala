// Paints pages. What is painted stays as long as it is right, because most drawings of the desk show the same pieces again.
import { pause, type Page } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { fill, h, paint } from '../dom.ts'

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

/** Small pictures that can wait until the large ones are on the screen. */
export type Gallery = {
  /**
   * The place of one picture. It is always the same element, and it shows the old picture until the new one is painted, so nothing goes
   * dark in between. from: whatever the picture depends on. It is made again when one of these is another one. Left out: nobody sees
   * it now, so it can wait.
   */
  place(id: string, from: readonly unknown[] | undefined, make: () => Element | undefined): HTMLElement
}

export function gallery(kind = 'pic'): Gallery {
  const places = new Map<string, { element: HTMLElement; from: readonly unknown[] }>(), waiting = new Map<string, () => void>()
  let busy = false
  async function work(): Promise<void> {
    busy = true
    while (waiting.size) {
      await pause()
      const [next] = waiting // asked for only now, because it may have become another one in the meantime
      if (!next) break
      waiting.delete(next[0])
      next[1]()
    }
    busy = false
  }
  return {
    place(id, from, make) {
      const known = places.get(id) ?? { element: h('span', { class: kind, 'aria-hidden': true }), from: [] }
      places.set(id, known)
      if (from && (from.length !== known.from.length || from.some((one, i) => one !== known.from[i]))) {
        known.from = from
        waiting.set(id, () => fill(known.element, make()))
        if (!busy) void work()
      }
      return known.element
    },
  }
}
