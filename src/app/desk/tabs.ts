// The head of the desk: which piece, the way to its colours and to the files. Below it stands whose piece it is, with the way to the
// next person and to all of them at once.
import { nameOf, ticked, type Person } from '../../lib/index.ts'
import type { Frame, Store, Tab } from '../contract.ts'
import { arrows, h, icon, marker, words, type Inside } from '../dom.ts'
import { OPEN } from '../open.ts'

const TABS: Tab[] = ['all', 'signature', 'card', 'greeting', ...(OPEN.certificate ? ['certificate' as const] : [])]

/** A word that is marked in yellow while it is chosen. */
function pressed(isOn: boolean, given: Parameters<typeof h>[1], ...inside: Inside[]): HTMLElement {
  const button = h('button', { ...given, class: 'd-tab' }, ...inside)
  if (isOn) marker(button)
  return button
}

/** download: what the button for the files says, because it also tells how far they are. */
export function headOf(store: Store, download: string, handOut: () => void): HTMLElement[] {
  const t = words(), { tab, slip } = store.view, isLook = slip === 'look'
  const tabs = TABS.map(one => pressed(one === tab && !isLook, {
    role: 'tab', id: `d-tab-${one}`, 'aria-selected': one === tab && !isLook, 'aria-controls': 'd-stage', tabindex: one === tab ? 0 : -1,
    'data-key': `tab-${one}`, onclick: () => store.show({ tab: one }),
  }, t.tabs[one]))
  const step = (event: KeyboardEvent): void => {
    // Asked for now, because the tab that has the focus stays on the page when the others are drawn again
    const there = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=tab]')], to = arrows(event, there, true)
    if (to) store.show({ tab: TABS[there.indexOf(to)]! })
  }
  return [
    h('div', { class: 'd-tabs', role: 'tablist', 'aria-label': t.deskName, onkeydown: step }, ...tabs),
    h('div', { class: 'd-ways' },
      pressed(isLook, {
        'aria-expanded': isLook, 'data-key': 'look', onclick: () => store.show({ slip: isLook ? undefined : 'look' }),
      },
        h('i', { class: 'd-dot', style: `background: ${store.doc.settings.colour}` }),
        h('span', { class: 'd-long' }, t.look), h('span', { class: 'd-short' }, t.lookShort)),
      h('button', { class: 'button d-get', 'data-key': 'download', onclick: handOut }, icon('get'), download)),
  ]
}

/** Before the first person comes the last one, so no arrow is ever dead. */
const beside = (people: Person[], person: Person, by: number): string =>
  people[(people.indexOf(person) + by + people.length) % people.length]!.id

/** "‹ › Huda Al-Warraq, 2 of 30", or "30 staff cards" while all of them lie on the desk. */
export function whoOf(store: Store, person: Person, frame: () => Frame): Inside[] {
  const t = words(), { doc: { people, settings }, view: { lang, tab, together, slip } } = store
  const some = tab === 'certificate' ? ticked(people, settings) : people
  const count = {
    all: '', signature: t.slips.signature.count(some.length), card: t.slips.card.count(some.length),
    greeting: t.slips.greeting.count(some.length),
    certificate: OPEN.certificate && t.slips.certificate.count(some.length),
  }[tab]
  const way = (all: boolean, label: string): HTMLElement => pressed(together === all, {
    'aria-pressed': together === all, 'data-key': `together-${all}`, onclick: () => store.show({ together: all }),
  }, label)
  const ways = tab !== 'all' && some.length > 1 &&
    h('div', { class: 'd-two', role: 'group', 'aria-label': t.tabs[tab] }, way(false, t.onePerson), way(true, t.together(some.length)))
  if (together) return [h('h2', {}, count), ways]

  const name = nameOf(person, lang)
  const arrow = (by: 1 | -1): HTMLElement => h('button', {
    'aria-label': by > 0 ? t.next : t.previous, 'data-key': by > 0 ? 'next' : 'previous',
    onclick: () => store.show({ person: beside(store.doc.people, person, by) }),
  }, icon(by > 0 ? 'next' : 'prev'))
  const edit = (): void => frame().openPerson(person.id)
  return [
    people.length > 1 && h('span', { class: 'd-arrows' }, arrow(-1), arrow(1)),
    h('h2', { lang: name === person.nameEn ? 'en' : 'ar' }, name),
    h('span', { class: 'd-of' }, t.of(people.indexOf(person) + 1, people.length)),
    tab === 'all' && !slip && h('button', { class: 'd-edit link', 'data-key': 'edit', 'aria-label': t.edit, onclick: edit },
      icon('edit'), h('span', {}, t.edit)),
    ways,
  ]
}
