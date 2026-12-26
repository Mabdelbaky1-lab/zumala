// Greeting, card and signature of one person, small and in a row that is pushed sideways: on a phone above the list, and above the slip
// "Logo and colour", so that everybody sees what a change does.
import type { Person } from '../../lib/index.ts'
import type { Tab } from '../contract.ts'
import { fill, h, words } from '../dom.ts'
import type { Bench } from './bench.ts'
import { easel, type Easel } from './easel.ts'
import type { Piece } from './grip.ts'
import { signaturePage } from './letter.ts'
import { piecesOf, spokenOf } from './pieces.ts'

/** Both rows can be on the page at the same time, and a painted piece can only be in one of them. */
const easels = new WeakMap<HTMLElement, Easel>()

export function stripOf(bench: Bench, place: HTMLElement, person: Person): void {
  const { store } = bench, { front, greeting } = piecesOf(bench, person), isPhone = innerWidth < 700
  const paint = easels.get(place) ?? easel(store), high = isPhone ? 168 : 232, signature = signaturePage(store, person)
  easels.set(place, paint)
  const piece = (one: Piece, tab: Tab, width: number): HTMLElement => {
    const name = spokenOf(bench, one, person)
    return h('button', {
      class: `d-art d-${one.page.kind}`, 'data-key': `strip-${tab}`, 'aria-label': `${words().change}: ${name}`,
      onclick: () => store.show({ tab }),
    }, paint(one.page, width, name))
  }
  const by = (one: Piece): number => (high * one.page.w) / one.page.h
  const design = store.designs().find(({ kind }) => kind === 'signature')!
  place.classList.add('d-strip')
  fill(place,
    piece(greeting, 'greeting', by(greeting)), piece(front, 'card', by(front)),
    signature && piece({ design, page: signature }, 'signature', signature.w * (isPhone ? 0.72 : 0.95)))
}
