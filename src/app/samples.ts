// The people that the page opens with are invented. What says so, and what takes them away, wherever somebody meets them.
import { nameOf } from '../lib/index.ts'
import type { Store } from './contract.ts'
import { both, words } from './dom.ts'
import { ownOf } from './store.ts'

/** The sentence about the invented people of the list, and the words on the button that takes them away. Nothing when nobody is invented. */
export function samplesIn(store: Store): { who: string; remove: string; isAll: boolean } | undefined {
  const { doc: { people }, view: { lang } } = store, names = people.filter(({ sample }) => sample).map(person => nameOf(person, lang))
  const n = names.length, [a = '', b = ''] = names, t = words().samples
  return n ? { who: t.who(n, a, b), remove: t.remove(n), isAll: n === people.length } : undefined
}
export const removeSamples = (store: Store): void => store.change(ownOf(store.doc), both(t => t.samples.gone))
