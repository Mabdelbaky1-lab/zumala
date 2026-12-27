// What the slips with the settings are made of. A setting holds for everybody, so each of them changes the store and nothing else.
import {
  changeOf, changeParts, designsOf, languageOf, LONGEST_DETAIL, LONGEST_WORDS, LOOKS, pagesOf, partsIn, sentence,
  type Design, type Lang, type Person, type Problem, type Settings, type Version,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { choice, fill, h, icon, paint, words, type IconName, type Inside } from '../dom.ts'
import type { Bench } from './bench.ts'
import { screenOf, within, type Size } from './room.ts'

export const hint = (...inside: Inside[]): HTMLElement => h('p', { class: 'hint' }, ...inside)
export const title = (name: string, sub?: string): HTMLElement => h('header', {}, h('h2', {}, name), sub !== undefined && hint(sub))
export const group = (name: string, ...inside: Inside[]): HTMLElement => h('fieldset', { class: 'group' }, h('legend', {}, name), ...inside)
export const link = (key: string, label: string, act: () => void, more = {}): HTMLElement =>
  h('button', { class: 'link d-link', 'data-key': key, onclick: act, ...more }, label)
export const button = (key: string, sign: IconName, label: string, act: () => void): HTMLElement =>
  h('button', { class: 'button lean', 'data-key': key, onclick: act }, icon(sign), label)

/** The cross in the corner of a sheet. */
export const closeButton = (act: () => void): HTMLElement =>
  h('button', { class: 'quiet d-close', 'data-key': 'close', 'aria-label': words().sheets.privacy.close, onclick: act }, icon('x'))

export const tick = (key: string, label: string, checked: boolean, act: (on: boolean) => void): HTMLElement =>
  h('label', {}, h('input', {
    type: 'checkbox', checked, 'data-key': key, onchange: event => act((event.currentTarget as HTMLInputElement).checked),
  }), label)
export const ticks = (...inside: Inside[]): HTMLElement => h('div', { class: 'ticks' }, ...inside)

/** A field for words in one of the two languages. more: what else the field gets, for example ontext. */
export const field = (key: string, label: string, lang: Lang, value: string, more = {}, ...below: Inside[]): HTMLElement =>
  h('label', { class: 'field' }, label,
    h('input', {
      class: 'input', 'data-key': key, lang, dir: lang === 'ar' ? 'rtl' : 'ltr', value, maxlength: LONGEST_DETAIL, ...more,
    }), ...below)

/** For words that have usual ones. An empty field brings these back, but not while somebody has only just taken out the old ones. */
export const usually = ({ redraw }: Bench, say: (text: string) => void) => ({
  maxlength: LONGEST_WORDS,
  ontext: (text: string) => { if (text.trim()) say(text) },
  onblur: (event: FocusEvent) => {
    if ((event.currentTarget as HTMLInputElement).value.trim()) return
    say('')
    redraw()
  },
})

/** The language of the screen comes first. */
export const inOrder = (lang: Lang, ar: HTMLElement, en: HTMLElement): HTMLElement[] => (lang === 'ar' ? [ar, en] : [en, ar])
/** The names of details and words end with their language. */
export const languageIn = (id: string): Lang => (/Ar$/.test(id) ? 'ar' : 'en')
export const comma = (lang: Lang): string => (lang === 'ar' ? '، ' : ', ')

/** Something that is only sometimes needed, behind a word that opens and closes it. */
export function toggle({ unfolded, redraw }: Bench, key: string, label: string): HTMLElement {
  const isOpen = unfolded.has(key)
  return link(key, label, () => {
    if (isOpen) unfolded.delete(key)
    else unfolded.add(key)
    redraw()
  }, { 'aria-expanded': isOpen })
}

/** One of several, each shown as a small picture. */
export function tiles<Id extends string>(
  name: string, label: string, kind: string, options: readonly (readonly [Id, string, HTMLElement])[], chosen: Id, act: (id: Id) => void,
  ...below: Inside[]
): HTMLElement {
  return group(label, h('div', { class: `tiles ${kind}` }, ...options.map(([id, word, picture]) => h('label', {},
    h('input', { type: 'radio', name, value: id, checked: id === chosen, 'data-key': `${name}-${id}`, onchange: () => act(id) }),
    picture, h('span', { class: 'word' }, word)))), ...below)
}

/**
 * How a piece of this person would look with other settings, as large as its room allows. from: the name of the difference, because the
 * settings are always new.
 */
export function wouldBe(
  { store, tiles: gallery }: Bench, from: string, person: Person, settings: Settings, wanted: Pick<Design, 'kind' | 'part'>, room: Size,
): HTMLElement {
  const { doc: { people, office, settings: now }, pictures } = store
  const depends = [person, now, office, languageOf(people), pictures.get(person.photo ?? ''), pictures.get(office.logo ?? ''), room.w]
  return gallery.place(from, depends, () => {
    const designs = designsOf(settings, office, people).filter(({ kind, part }) => kind === wanted.kind && part === wanted.part)
    const [made] = pagesOf(person, { ...store.job(), designs })
    return made && paint(made.page, pictures, within(room, made.page).w, '')
  })
}

/**
 * The seven styles. Each one holds for the signature and for the card, so both slips that offer it say the same. A card can lie down or
 * stand, and the small pictures turn with it. On a phone they are one row that is pushed sideways. more: what else is to be said about them.
 */
export function styles(bench: Bench, person: Person, more = ''): HTMLElement {
  const { store } = bench, { settings } = store.doc, { card } = settings, t = words().slips.look
  const room = screenOf(innerWidth) === 'phone' ? { w: 82, h: 104 } : { w: 56, h: 72 }
  const looks = LOOKS.card.map(({ id, name }) => {
    const picture = wouldBe(bench, `look-${id}`, person, { ...settings, card: { ...card, look: id } }, { kind: 'card', part: 'front' }, room)
    return [id, name[store.view.lang], picture] as const
  })
  const choose = (look: string): void =>
    changeSettings(store, { signature: { ...store.doc.settings.signature, look }, card: { ...store.doc.settings.card, look } })
  return tiles('d-look', t.style, 'd-styles', looks, card.look, choose, hint(t.notes[card.look as keyof typeof t.notes], ' ', more))
}

export const changeSettings = (store: Store, next: Partial<Settings>): void =>
  store.change({ settings: { ...store.doc.settings, ...next } })

/** The languages of one kind of piece. What the list asks for by itself is no change, so a new list can still decide. */
export function languages(store: Store, kind: 'signature' | 'greeting', label: string): HTMLElement {
  const usual = languageOf(store.doc.people)
  return versions(kind, label, store.doc.settings[kind].version ?? usual, version =>
    changeSettings(store, { [kind]: { ...store.doc.settings[kind], version: version === usual ? undefined : version } }))
}
export function versions(name: string, label: string, chosen: Version, act: (version: Version) => void): HTMLElement {
  const t = words().slips.signature
  return choice(`d-version-${name}`, label, [['both', t.both], ['ar', t.ar], ['en', t.en]], chosen, act)
}

/** The parts of a design that show these details, for example 'title' in both languages or 'nameAr' alone. */
const showing = (design: Design, details: readonly string[]): ReturnType<typeof partsIn> =>
  partsIn({ ...design, layers: design.layers.filter(({ id }) => details.includes(id) || details.includes(id.replace(/(Ar|En)$/, ''))) })

/**
 * Shows or hides parts for everybody. A part that the look itself shows or hides like this keeps no change. A code that is hidden is simply
 * not chosen any more: else the other parts would go on making room for it.
 */
export function showParts(store: Store, design: Design, ids: string[], on: boolean): void {
  if (ids.includes('code')) return changeSettings(store, { card: { ...store.doc.settings.card, code: undefined } })
  const { settings, office, people } = store.doc
  const isOff = (now: Settings, id: string): boolean => {
    const same = designsOf(now, office, people).find(({ kind, part }) => kind === design.kind && part === design.part)!
    return showing(same, [id])[0]?.hidden ?? false
  }
  store.change({
    settings: ids.reduce((now, id) => {
      const { hidden: _, ...rest } = changeOf(now, design, id) ?? {}, usual = changeParts(now, design, id, rest)
      return isOff(usual, id) === !on ? usual : changeParts(now, design, id, { ...rest, hidden: !on })
    }, settings),
  })
}

/** Ticks for details that can be left out, each with its word. A detail that the look does not have gets none. */
export function partTicks(store: Store, design: Design, details: readonly (readonly [string[], string])[]): HTMLElement[] {
  return details.flatMap(([wanted, label]) => {
    const parts = showing(design, wanted), act = (on: boolean): void => showParts(store, design, parts.flatMap(({ ids }) => ids), on)
    return parts.length ? [tick(`part-${design.part}-${wanted[0]}`, label, parts.some(({ hidden }) => !hidden), act)] : []
  })
}

/** "Show the hidden part": brings back what was hidden by hand. */
export function hiddenLink(store: Store, designs: Design[]): HTMLElement | false {
  const hidden = designs.flatMap(design => partsIn(design)
    .filter(({ ids }) => ids.some(id => changeOf(store.doc.settings, design, id)?.hidden))
    .map(({ ids }) => ({ design, ids })))
  return hidden.length > 0 && link('unhide', words().slips.part.hidden(hidden.length), () => {
    for (const { design, ids } of hidden) showParts(store, design, ids, true)
  })
}

/** What is to be said about a look and not about a person. */
export function remarks(store: Store, codes: readonly Problem['code'][], about: Problem['field']): HTMLElement[] {
  const { doc: { people }, view: { lang } } = store
  return store.problems()
    .filter(({ code, field }) => codes.includes(code) && field === about)
    .map(problem => {
      const { reason, help } = sentence(problem, people)
      return h('p', { class: `d-remark${problem.sure ? ' wrong' : ''}` }, reason[lang], help && ` ${help[lang]}`)
    })
}

/** Pushes a row sideways until this one stands in its middle, or as near to it as the row goes. */
export function bringToMiddle(row: HTMLElement, one: HTMLElement | null): void {
  const middle = (element: HTMLElement): number => element.getBoundingClientRect().left + element.offsetWidth / 2
  if (one) row.scrollLeft += middle(one) - middle(row)
}

/**
 * Gives the slip its content and a name. The row of the styles stays where somebody has pushed it, but a style that was not chosen in it,
 * for example by Undo, comes into sight.
 */
export function drawSlip(slip: HTMLElement, name: string, ...inside: Inside[]): void {
  const rowIn = (): HTMLElement | null => slip.querySelector('.d-styles')
  const chosenIn = (row: HTMLElement | null): HTMLInputElement | null | undefined => row?.querySelector('input:checked')
  const before = rowIn(), far = before?.scrollLeft, look = chosenIn(before)?.value
  slip.setAttribute('aria-label', name)
  fill(slip, ...inside)
  const row = rowIn(), chosen = chosenIn(row)
  if (!row || !chosen) return
  if (chosen.value === look) row.scrollLeft = far!
  else bringToMiddle(row, chosen)
}
