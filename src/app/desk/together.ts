// All signatures, cards, greetings or certificates at once, small, each with what is wrong on it. Only what is in sight is painted.
import { fieldsIn, sentence, ticked, type Page, type Person, type Problem } from '../../lib/index.ts'
import { h, paint, type Inside } from '../dom.ts'
import { gallery } from '../gallery.ts'
import type { Bench } from './bench.ts'
import type { Piece } from './grip.ts'
import { ringsOn } from './over.ts'
import { piecesOf, spokenOf } from './pieces.ts'
import { smallIn, type Screen } from './room.ts'

export type Together = { cells(person: Person, screen: Screen, width: number): Inside[] }

/** stage: what is scrolled. redraw: is called when others have come into sight. */
export function together(bench: Bench, stage: HTMLElement): Together {
  const { store } = bench, pictures = gallery('d-small'), seen = new Set<string>()
  const watch = new IntersectionObserver(entries => {
    const fresh = entries.filter(({ isIntersecting }) => isIntersecting).map(({ target }) => (target as HTMLElement).dataset.person!)
      .filter(id => !seen.has(id))
    for (const id of fresh) seen.add(id)
    if (fresh.length) bench.redraw()
  }, { root: null, rootMargin: '300px' })

  /** The first mistake of this person that belongs to this piece, also one that leaves nothing to put a circle around. */
  const wrongOn = ({ design }: Piece, { id }: Person): Problem | undefined => store.problems().find(({ sure, person, others, field }) =>
    sure && (person === id || others?.includes(id)) && fieldsIn([design]).some(one => one === field))

  function cell(person: Person, isChosen: boolean, width: number): HTMLElement {
    const { lang, tab } = store.view, { people } = store.doc, piece = pieceFor(bench, person)!, { page } = piece, scale = width / page.w
    const wrong = wrongOn(piece, person), label = wrong && sentence(wrong, people).label[lang]
    const picture = pictures.place(`${tab}-${person.id}`, seen.has(person.id) ? [page, width] : undefined,
      () => paint(page, store.pictures, width, ''))
    picture.style.setProperty('aspect-ratio', `${page.w} / ${page.h}`)
    picture.style.setProperty('background', groundOf(page))
    return h('button', {
      class: `d-cell d-${page.kind}${isChosen ? ' d-on' : ''}`, 'data-key': `cell-${person.id}`, 'data-person': person.id,
      'aria-label': [spokenOf(bench, piece, person), label].filter(Boolean).join(lang === 'ar' ? '، ' : ', '),
      onclick: () => store.show({ person: person.id }),
    },
      h('span', { class: 'd-art' }, picture, h('span', { class: 'd-over' }, ...ringsOn(page, scale, store.problems(), person.id))),
      label && h('small', {}, label))
  }

  return {
    cells(person, screen, width) {
      const { tab } = store.view, { people, settings } = store.doc, some = tab === 'certificate' ? ticked(people, settings) : people
      if (tab === 'all') return []
      const { n, w } = smallIn(screen, width, tab), small = tab === 'signature' ? w - 32 : w
      const cells = some.map(one => cell(one, one.id === person.id, small))
      queueMicrotask(() => { watch.disconnect(); for (const one of stage.querySelectorAll('.d-cell')) watch.observe(one) })
      return [h('div', { class: 'd-grid', style: `--n: ${n}` }, ...cells)]
    },
  }
}

function pieceFor(bench: Bench, person: Person): Piece | undefined {
  const { tab } = bench.store.view, { front, greeting, certificate } = piecesOf(bench, person)
  return tab === 'card' ? front : tab === 'greeting' ? greeting : tab === 'certificate' ? certificate
    : bench.store.pages(person).find(({ design }) => design.kind === 'signature')
}

/** The colour of a piece that is not painted yet, so nothing blinks while somebody scrolls. */
const groundOf = ({ items }: Page): string => {
  const ground = items.find(({ id }) => id === 'ground')
  return ground?.kind === 'shape' ? ground.fill : '#ffffff'
}
