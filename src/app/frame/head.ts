// The paper above the list: the name of the page, its promise with the two buttons, and the head of the list.
import { countOf, linesOf, type Act, type Line, type Problem } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { circle, h, icon, sign, words, type IconName } from '../dom.ts'
import { CODE } from '../links.ts'

/** title: the name is the heading of the page as long as the promise does not stand there. */
export function brand(store: Store, title: boolean, openMenu: (button: HTMLElement) => void, menuIsOpen: boolean): HTMLElement {
  const t = words()
  return h('header', { class: 'f-brand pad' },
    sign(),
    title ? h('h1', {}, t.name) : h('strong', {}, t.name),
    h('span', { lang: t.otherLang }, t.otherName),
    h('button', { class: 'quiet', lang: t.otherLang, 'data-key': 'language', onclick: () => store.show({ lang: t.otherLang }) }, t.other),
    h('button', {
      class: 'quiet f-more', 'aria-label': t.menu, title: t.menu, 'aria-haspopup': 'menu', 'aria-expanded': menuIsOpen, 'data-key': 'menu',
      onclick: event => openMenu(event.currentTarget as HTMLElement),
    }, icon('more')))
}

/** Where the code is. A visitor sees it without opening anything, and it is quieter than everything around it. */
export const source = (key: string): HTMLElement =>
  h('a', { class: 'f-source', href: CODE, target: '_blank', rel: 'noopener', 'data-key': key }, words().source)

export type PromiseActs = { paste(): void; open(): void; how(button: HTMLElement): void }
export function promise(act: PromiseActs): HTMLElement {
  const t = words()
  return h('div', { class: 'f-hello pad' },
    h('h1', {}, t.h1),
    h('div', { class: 'f-go' },
      h('button', { class: 'button main', 'data-key': 'paste', onclick: act.paste }, icon('paste'), t.paste),
      h('button', { class: 'button', 'data-key': 'open', onclick: act.open }, icon('file'), t.open)),
    h('p', { class: 'f-trust' },
      h('span', {}, t.trust),
      h('button', {
        class: 'link', 'aria-haspopup': 'dialog', 'data-key': 'how', onclick: event => act.how(event.currentTarget as HTMLElement),
      }, t.how),
      source('source')))
}

export type HeadActs = { next(): void; add(): void; find(): void }
/** small: the paper is narrow or a phone. Then there is less beside the name. */
export function headOf(store: Store, small: boolean, canAdd: boolean, act: HeadActs): HTMLElement {
  const t = words(), { doc: { people, office }, view: { lang } } = store, isSample = people.every(({ sample }) => sample)
  const name = (lang === 'ar' ? office.officeAr || office.officeEn : office.officeEn || office.officeAr) || t.listName
  const button = (key: 'add' | 'find', image: IconName, act: () => void): HTMLElement =>
    h('button', { class: 'quiet', 'aria-label': t[key], title: t[key], 'data-key': key, onclick: act }, icon(image))
  return h('div', { class: 'f-head pad' },
    h('h2', {}, h('span', {}, name)),
    !small && people.length > 0 && h('span', { class: 'f-count' }, isSample ? t.sample(people.length) : t.people(people.length)),
    people.length > 0 && toFixButton(store.problems(), act.next),
    canAdd && people.length > 0 && button('add', 'plus', act.add),
    people.length > 0 && button('find', 'find', act.find))
}

function toFixButton(problems: readonly Problem[], next: () => void): HTMLElement {
  const t = words(), { fix, ask } = countOf(problems)
  if (!fix && !ask) return h('span', { class: 'f-good' }, t.allGood)
  // The number gets the circle. Arabic says one and two without a number.
  const text = fix ? t.toFix(fix) : t.questions(ask), [, number, rest] = /^([\d,]+) (.*)$/.exec(text) ?? [, '', text]
  const counted = number && h('span', { class: 'f-many' }, number)
  if (counted && fix) circle(counted, 'small', 'to fix')
  return h('button', { class: `f-fix${fix ? ' f-wrong' : ''}`, 'data-key': 'to-fix', onclick: next }, counted, h('span', {}, rest))
}

/** What is to say about the whole list. most: so many lines. When one is settled, the next one moves up. */
export function wholeLines(store: Store, most: number, act: (does: Act['does'], problem: Problem) => void): HTMLElement[] {
  const { doc: { people }, view: { lang } } = store
  // One name or two show by themselves what they do not have, and there is no list yet that could lack something
  const isSaid = ({ problem: { code } }: Line): boolean => people.length > 2 || !/^(name\..+|photo)\.missing$/.test(code)
  return linesOf(store.problems(), people).filter(isSaid).slice(0, most).map(({ problem, head, text, act: first, other }) => {
    const button = (one: Act): HTMLElement => h('button', {
      class: 'button lean', 'data-key': `line-${problem.code}-${one.does}`, onclick: () => act(one.does, problem),
    }, one.does === 'again' && icon('paste'), one.does === 'photos' && icon('photo'), one.label[lang])
    return h('div', { class: `f-line pad${head ? ' f-whole' : ''}` },
      h('p', {}, head && h('b', {}, head[lang]), text[lang]),
      (first || other) && h('div', { class: 'f-do' }, first && button(first), other && button(other)))
  })
}
