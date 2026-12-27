// The three places on a phone, within reach of a thumb: the list, the results, the download. While a list comes in they are not there.
import { countOf } from '../../lib/index.ts'
import type { Others, Store, View } from '../contract.ts'
import { fill, h, icon, words, type IconName } from '../dom.ts'

const ICONS: Record<View['place'], IconName> = { list: 'list', results: 'see', download: 'get' }

export function phoneBar(store: Store, others: Others): { place: HTMLElement; draw(): void } {
  const bar = h('nav', { class: 'f-places' })
  function draw(): void {
    const t = words(), { view: { place: now } } = store, { fix } = countOf(store.problems())
    const go = (place: View['place']) => (): void => {
      if (place === 'download') others.desk().handOut()
      else store.show({ place, paper: 'list' })
      scrollTo(0, 0)
    }
    const button = (place: View['place']): HTMLElement => h('button', {
      'aria-current': place === now ? 'page' : undefined, 'data-key': `place-${place}`, onclick: go(place),
      'aria-label': place === 'list' && fix ? `${t.places.list}, ${t.toFix(fix)}` : undefined,
    }, icon(ICONS[place]), place === 'list' && fix > 0 && h('i', {}, String(fix)), h('span', {}, t.places[place]))
    fill(bar, button('list'), button('results'), button('download'))
  }
  return { place: bar, draw }
}
