// The rows of the list. Each one is drawn once and kept until something in it changes, so a change in a list of 500 people costs what
// it has changed. Of a longer list only those rows are there that somebody can see.
import type { Field, Person, Problem } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { fill, h, icon, ROOMY, words } from '../dom.ts'
import { rowOf } from './row.ts'
import { rowView, type Look } from './row-view.ts'

export type Listed = {
  people: readonly Person[]
  /** The columns, in the order of the page. */
  columns: readonly Field[]
  size: Look['size']
  /** Who gets a certificate, while these are given out. */
  ticked?: readonly string[] | undefined
  /** What is open below a person, or at the end of the list when no person is named. */
  below?: { person?: string; box: HTMLElement } | undefined
  /** What stands after the last row. */
  end?: HTMLElement | false | undefined
}
export type Acts = {
  /** A row was pressed. */
  choose(id: string): void
  /** Somebody goes through the list with the arrow keys. */
  walk(id: string): void
  /** Enter on the row: what is wrong with this person, or else the form. */
  enter(id: string): void
  edit(id: string): void
  tick(id: string): void
}

const ALL = 500    // rows. A longer list only has those in sight.
const AROUND = 20  // rows more on both sides, so that nobody sees an empty place while scrolling

type List = { place: HTMLElement; draw(listed: Listed): void; row(id: string): HTMLElement | undefined }
export function mountList(store: Store, acts: Acts): List {
  let kept = new Map<string, { key: unknown[]; element: HTMLElement }>(), now: Listed | undefined, first = 0
  const height = (): number => (matchMedia(ROOMY).matches ? 48 : 56)

  const grid = h('div', { role: 'grid' })
  const idOf = (event: Event): string | undefined => (event.target as Element).closest<HTMLElement>('.f-row')?.dataset.id
  const place = h('div', {
    class: 'f-rows',
    onclick: event => {
      const id = idOf(event), target = event.target as Element
      if (!id) return
      if (target.closest('.f-pen')) acts.edit(id)
      else if (target.closest('.f-tick')) acts.tick(id)
      else acts.choose(id)
    },
    ondblclick: event => {
      const id = idOf(event)
      if (id && !now?.ticked) acts.edit(id)
    },
    onkeydown: event => {
      const row = event.target as HTMLElement, id = row.dataset.id
      if (!id || !now || event.altKey || event.ctrlKey || event.metaKey) return
      const { people } = now, at = people.findIndex(person => person.id === id), last = people.length - 1
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: last, PageDown: at + 10, PageUp: at - 10 }[event.key]
      const act = { Enter: acts.enter, F2: acts.edit, ' ': now.ticked && acts.tick }[event.key]
      if (to === undefined && !act) return
      event.preventDefault()
      if (act) act(id)
      else acts.walk(people[Math.min(Math.max(to!, 0), last)]!.id)
    },
    onscroll: () => look(),
  })
  addEventListener('scroll', () => look(), { passive: true })
  addEventListener('resize', () => look())

  /** The first row in sight. On a phone the whole page is pushed up, on a wide screen only the list. */
  const firstSeen = (): number =>
    Math.floor((matchMedia(ROOMY).matches ? place.scrollTop : Math.max(0, -grid.getBoundingClientRect().top)) / height())
  function look(): void {
    if (now && now.people.length > ALL && Math.abs(firstSeen() - first) > AROUND / 2) draw(now)
  }

  function draw(listed: Listed): void {
    now = listed
    const { people, columns, size, ticked, below, end } = listed, { doc, view, pictures } = store, { lang, person: chosen } = view
    const t = words(), known = kept, scope = { sample: doc.sample, ...(doc.office.home && { home: doc.office.home }) }
    kept = new Map()
    const about = new Map<string, Problem[]>()
    if (!ticked) for (const problem of store.problems()) {
      if (problem.person) about.set(problem.person, [...(about.get(problem.person) ?? []), problem])
    }
    const nobody = !people.some(({ id }) => id === chosen), shown = columns.join()

    function row(person: Person, i: number): HTMLElement {
      const { id } = person, own = about.get(id) ?? [], isChosen = id === chosen || (nobody && !i)
      const key = [
        person, isChosen, i, size, lang, shown, ticked?.includes(id), pictures.get(person.photo ?? ''),
        scope.sample, scope.home, JSON.stringify(own),
      ]
      const old = known.get(id)
      if (old?.key.every((one, k) => one === key[k])) {
        kept.set(id, old)
        return old.element
      }
      const element = rowView(
        rowOf(person, own, columns, lang, ticked, scope),
        person,
        { lang, columns, size, chosen: isChosen, bar: i % 2 === 0, place: i + 1, pictures },
      )
      if (nobody) element.setAttribute('aria-selected', 'false') // the first one is only where the Tab key stops
      kept.set(id, { key, element })
      return element
    }

    first = people.length > ALL ? firstSeen() : 0
    const till = people.length > ALL ? first + Math.ceil(innerHeight / height()) + AROUND : people.length
    const inside: HTMLElement[] = []
    let next = 0
    const space = (rows: number): HTMLElement => h('div', { role: 'presentation', style: `height: ${rows * height()}px` })
    people.forEach((person, i) => {
      if ((i < first - AROUND || i > till) && person.id !== chosen) return
      if (i > next) inside.push(space(i - next))
      inside.push(row(person, i))
      if (below && below.person === person.id) inside.push(below.box)
      next = i + 1
    })
    if (next < people.length) inside.push(space(people.length - next))
    if (below && !below.person) inside.push(below.box)
    grid.setAttribute('aria-label', t.listName)
    grid.setAttribute('aria-rowcount', String(people.length))
    fill(grid, ...inside)
    fill(place, grid, end)
    // The row with the focus stays on the page and has become what the new one is, see fill().
    for (const [id, one] of kept) if (!one.element.isConnected) one.element = rowIn(id) ?? one.element
  }
  const rowIn = (id: string): HTMLElement | undefined => grid.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`) ?? undefined
  return { place, draw, row: rowIn }
}

/** "Add a person" at the end of the list. */
export const addRow = (act: () => void): HTMLElement =>
  h('button', { class: 'f-add', 'data-key': 'add-row', onclick: act }, icon('plus'), words().add)
