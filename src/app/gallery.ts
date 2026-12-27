// Small pictures: looks to choose from, occasions, everybody at once. They are painted between two turns of the page, so nobody waits for
// them, and only when something under them has changed.
import { pause } from '../lib/index.ts'
import { fill, h } from './dom.ts'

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
