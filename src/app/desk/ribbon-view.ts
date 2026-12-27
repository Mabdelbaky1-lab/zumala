// The woven name above the pieces. It is painted once and then uncovered, in the direction in which the name is read.
import { firstNameOf, ribbon, type Person } from '../../lib/index.ts'
import { h, paint, words, type Inside } from '../dom.ts'
import { OPEN } from '../open.ts'
import type { Bench } from './bench.ts'

const HIGH = 40

export function ribbonView({ store, others }: Bench): (person: Person, width: number) => Inside[] {
  let from = '', woven = '', band = h('span')
  return (person, width) => {
    const t = words().ribbon, name = firstNameOf(person, store.view.lang), { colours } = store.designs()[0]!
    const whose = person.nameAr || person.nameEn || '', now = [whose, width, colours.brand, colours.spark, colours.deep, devicePixelRatio].join()
    if (now !== from) {
      from = now
      // It is woven once for each name. In another width or colour, or when it comes back, it simply stands there.
      const way = whose !== woven && (person.nameAr ? 'd-arabic' : 'd-latin')
      woven = whose
      band = h('span', { class: `d-band ${way || ''}`.trim(), 'aria-hidden': true, onanimationend: () => { band.className = 'd-band' } },
        paint(ribbon(person, width, HIGH, colours), store.pictures, width, ''))
    }
    const letters = (event: MouseEvent): void => others.more().letters(event.currentTarget as HTMLElement)
    return [
      band,
      h('p', {}, h('b', {}, t.h(name)), ' ', t.p, ' ',
        OPEN.letters && h('button', { class: 'link', 'data-key': 'letters', 'aria-label': t.label(name), onclick: letters }, t.open)),
    ]
  }
}
