// What one button saves: a picture, all thirty, the folder of one person. One at a time, and while it is made its progress stands
// where the buttons were.
import { making, save, type Job } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { both, fill, h, note, say, words, type Inside } from '../dom.ts'
import { askBeforeLeaving } from '../way-back.ts'

export type Made = { name: string; data: Blob | Uint8Array | string }
export type Saver = {
  /** job: with the progress and the end of this work in it. */
  save(make: (job: Job) => Promise<Made>): Promise<void>
  /** The line below a piece: its size and its buttons, or how far the work is. */
  foot(...inside: Inside[]): HTMLElement
}

const SLOW = 400 // ms. Whatever is ready sooner needs no progress, and nothing flickers.

export function saver(store: Store, redraw: () => void): Saver {
  let work: AbortController | undefined, isSlow = false
  const progress = h('span', { class: 'd-step' })
  return {
    async save(make) {
      if (work) return
      const { signal } = work = new AbortController()
      askBeforeLeaving('saving', true)
      const clock = setTimeout(() => { isSlow = true; redraw() }, SLOW)
      fill(progress)
      try {
        const file = await make(store.job({ signal, progress: step => fill(progress, making(step)[store.view.lang]) }))
        signal.throwIfAborted()
        save(file.data, file.name)
        say(words().sheets.ready.saved)
      } catch {
        note(both(t => (signal.aborted ? t.notes.stopped : t.notes.failed)))
      }
      clearTimeout(clock)
      work = undefined
      askBeforeLeaving('saving', false)
      isSlow = false
      redraw()
    },
    foot(...inside) {
      if (!isSlow) return h('div', { class: 'd-foot' }, ...inside)
      const stop = h('button', { class: 'button lean', 'data-key': 'stop', onclick: () => work?.abort() }, words().sheets.making.stop)
      return h('div', { class: 'd-foot' }, progress, stop)
    },
  }
}
