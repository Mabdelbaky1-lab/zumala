// A button that makes a file. It can take a moment, so a second click meanwhile does nothing.
import { save } from '../../lib/index.ts'
import { both, h, icon, note } from '../dom.ts'

/** make gives the content and the name of the file. off: there is nothing to put into it. */
export function fileButton(
  key: string, label: string, make: () => Promise<[data: Blob | Uint8Array, name: string]>, off = false,
): HTMLElement {
  return h('button', {
    class: 'button lean m-file', 'data-key': key, disabled: off,
    onclick: async ({ currentTarget }) => {
      const button = currentTarget as HTMLElement
      if (button.hasAttribute('aria-busy')) return
      button.setAttribute('aria-busy', 'true')
      try {
        save(...await make())
      } catch {
        note(both(t => t.notes.failed))
      }
      button.removeAttribute('aria-busy')
    },
  }, icon('get'), label)
}
