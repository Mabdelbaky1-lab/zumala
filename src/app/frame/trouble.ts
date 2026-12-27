// A file that cannot be used: why, and what works. It stands in the place of the promise, and the list below it stays as it was.
import { ListError, TROUBLE, type ListTrouble } from '../../lib/index.ts'
import { h, icon, withFile, words } from '../dom.ts'

/** file: nothing when the list was pasted. */
export type Trouble = { why: ListTrouble; file?: string }
/** Any other mistake than ours means that the file is damaged. */
export const troubleOf = (error: unknown, file?: string): Trouble =>
  ({ why: error instanceof ListError ? error.trouble : 'broken', ...(file && { file }) })

/** For these it helps to open the file in Excel, or to copy the cells there. The others say themselves what helps. */
const TWO_WAYS: readonly ListTrouble[] = ['old-excel', 'broken', 'not-a-list']

export function troubleBox({ why, file }: Trouble, act: { paste(): void; choose(): void; close(): void }): HTMLElement {
  const t = words(), { unreadable: u } = t, lang = t.dir === 'rtl' ? 'ar' : 'en'
  const { label, reason } = TROUBLE[why](`\u2068${file ?? ''}\u2069`)
  return h('div', { class: 'f-note f-trouble', role: 'alert' },
    h('button', { class: 'quiet f-x', 'aria-label': t.sheets.privacy.close, 'data-key': 'trouble-close', onclick: act.close }, icon('x')),
    h('h1', { tabindex: -1 }, file ? u.h : u.pasted),
    h('p', {}, ...(file ? withFile(`${label[lang]} `) : []), u.kept),
    ...(file && TWO_WAYS.includes(why)
      ? [h('p', {}, h('b', {}, u.do)), h('ol', {}, h('li', {}, u.a), h('li', {}, u.b))]
      : [h('p', {}, reason[lang])]),
    h('div', { class: 'f-go' },
      h('button', { class: 'button main', 'data-key': 'trouble-paste', onclick: act.paste }, icon('paste'), t.paste),
      h('button', { class: 'button', 'data-key': 'trouble-choose', onclick: act.choose }, u.other)))
}
