// Who gets a certificate. While that tab is open, the list is the place to say so.
import { ticked } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { h, icon, words } from '../dom.ts'
import { OPEN } from '../open.ts'

export const isTicking = ({ view }: Store): boolean => OPEN.certificate && view.tab === 'certificate' && view.paper === 'list'

/** The ids of those who get one, or nothing while nobody is asked about it. */
export const chosenOnes = (store: Store): string[] | undefined =>
  (isTicking(store) ? ticked(store.doc.people, store.doc.settings).map(({ id }) => id) : undefined)

function choose({ change, doc: { settings } }: Store, people: string[]): void {
  change({ settings: { ...settings, certificate: { ...settings.certificate, people } } })
}
export function toggle(store: Store, id: string): void {
  const now = chosenOnes(store) ?? []
  choose(store, now.includes(id) ? now.filter(one => one !== id) : [...now, id])
}

/** "12 chosen, Everyone, Nobody", in the place of the head of the list. */
export function ticksHead(store: Store, find: () => void): HTMLElement {
  const t = words(), { certificate } = t.slips, everyone = store.doc.people.map(({ id }) => id)
  const link = (key: string, text: string, people: string[]): HTMLElement =>
    h('button', { class: 'link', 'data-key': `tick-${key}`, onclick: () => choose(store, people) }, text)
  return h('div', { class: 'f-head f-ticks pad' },
    h('h2', { role: 'status' }, certificate.chosen(chosenOnes(store)!.length)),
    link('all', certificate.everyone, everyone),
    link('none', certificate.nobody, []),
    h('button', { class: 'quiet', 'aria-label': t.find, title: t.find, 'data-key': 'find', onclick: find }, icon('find')))
}
