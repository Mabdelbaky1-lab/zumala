// Finding somebody. The field stands in the place of the head of the list, and the list shows who was found.
import { h, icon, words } from '../dom.ts'

export type SearchActs = { type(words: string): void; close(): void; add(): void; toList(): void }

export function searchHead(typed: string, found: number, act: SearchActs): HTMLElement {
  const t = words()
  const field = h('input', {
    type: 'search', value: typed, autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', 'data-key': 'search',
    'aria-label': t.find, placeholder: t.search.label,
    oninput: event => act.type((event.target as HTMLInputElement).value),
    onkeydown: event => {
      if (event.key !== 'ArrowDown' && event.key !== 'Enter') return
      event.preventDefault()
      act.toList()
    },
  })
  return h('div', { class: 'f-head pad' },
    h('label', { class: 'f-search' }, icon('find'), field),
    h('span', { class: 'f-count' }, found > 0 && t.search.found(found)),
    h('button', {
      class: 'quiet', 'aria-label': t.search.close, title: t.search.close, 'data-key': 'search-close', onclick: act.close,
    }, icon('x')))
}

export const nobodyFound = (typed: string, act: SearchActs): HTMLElement =>
  h('div', { class: 'f-note' },
    h('p', {}, h('b', {}, words().search.none(typed.trim()))),
    h('button', { class: 'link', 'data-key': 'search-add', onclick: act.add }, words().search.add))
