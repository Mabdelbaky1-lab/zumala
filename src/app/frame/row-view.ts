// How a row of the list looks: with all its columns on the wide paper, and in its short form beside a large piece and on a phone.
import type { Field, Lang, Person, Pictures } from '../../lib/index.ts'
import { circle, h, icon, ltr, marker, words, type Inside, type Ringed } from '../dom.ts'
import { face } from './face.ts'
import { briefly, dirOf, nameFieldOf, type Cell, type Row } from './row.ts'

export type Look = {
  lang: Lang
  /** The columns that stand there. */
  columns: readonly Field[]
  /** wide: every column. slim: photo, name and what is wrong. phone: the slim one, with more room and a pen. */
  size: 'wide' | 'slim' | 'phone'
  chosen: boolean
  /** The list is one stop of the Tab key: the chosen row, or the first one. */
  stop: boolean
  /** The green bars take turns. */
  bar: boolean
  /** Where the row stands in the whole list, from 1. */
  place: number
  pictures: Pictures
}

const RINGS: Partial<Record<Field, Ringed>> = {
  photo: 'photo', nameAr: 'name', nameEn: 'name', mobile: 'phone', phone: 'phone', email: 'mail', number: 'small',
}
const TITLES = { nameAr: 'titleAr', nameEn: 'titleEn' } as const

/** Something with the red circle around it, as long as it is wrong. */
function ringed(inside: HTMLElement, wrong: boolean, field: Field, whose: string): HTMLElement {
  if (wrong) circle(inside, RINGS[field], whose)
  return inside
}
const textOf = ({ text, dir }: Cell): Inside => (dir === 'ltr' ? ltr(text) : text)
const cellOf = (inside: Inside[], given = {}): HTMLElement => h('span', { role: 'gridcell', ...given }, ...inside)

export function rowView(row: Row, person: Person, look: Look): HTMLElement {
  const { chosen, stop, bar, place, size, lang } = look
  const inside = size === 'wide' ? wide(row, person, look) : slim(row, person, look)
  const tick = row.tick !== undefined &&
    h('input', { type: 'checkbox', class: 'f-tick', tabindex: '-1', 'aria-hidden': 'true', checked: row.tick })
  const element = h('div', {
    class: `f-row${bar ? ' f-bar' : ''}${chosen ? ' f-chosen' : ''}`,
    role: 'row',
    tabindex: stop ? 0 : -1,
    'aria-selected': chosen,
    'aria-rowindex': place,
    'aria-label': row.spoken,
    'aria-keyshortcuts': 'F2',
    'data-id': person.id,
    'data-key': `row-${person.id}`,
    lang,
  }, tick, ...inside)
  if (chosen) marker(element)
  return element
}

function wide(row: Row, person: Person, { lang, columns, pictures }: Look): HTMLElement[] {
  const { cells, note, id } = row, find = (field: Field): Cell | undefined => cells.find(cell => cell.field === field)
  const extra = cells.filter(({ field, circle }) => circle && !columns.includes(field))
  // A note about something that has no place in the row stands below the name.
  const at = note && (columns.includes(note.at) || extra.some(({ field }) => field === note.at)) ? note.at : nameFieldOf(person, lang)
  const said = (field: Field): HTMLElement | undefined =>
    (note && at === field ? h('small', { class: note.sure ? 'f-wrong' : 'f-ask', lang }, note.text) : undefined)
  const blank = (cell: Cell): Inside => (cell.circle || said(cell.field)
    ? ringed(h('span', { class: 'f-blank' }, said(cell.field) ?? h('span', { class: 'f-hole' })), cell.circle, cell.field, id)
    : undefined)

  const name = (field: 'nameAr' | 'nameEn'): HTMLElement => {
    const cell = find(field)!, title = person[TITLES[field]], own = field === 'nameAr' ? 'ar' : 'en'
    const wrongTitle = extra.find(one => one.field === TITLES[field])
    const given = { class: `f-name${cell.circle && !cell.empty ? ' f-round' : ''}` }
    if (cell.empty) return cellOf([blank(cell)], given)
    const below = wrongTitle?.empty ? blank(wrongTitle) : title && h('small', { lang: own, dir: dirOf(field) }, title)
    const first = h('b', { lang: own, dir: dirOf(field) }, h('span', {}, cell.text))
    return cellOf([ringed(first, cell.circle, field, id), said(field) ?? below], given)
  }
  const mobile = (): HTMLElement => {
    const cell = find('mobile'), more = extra.find(({ field }) => !field.startsWith('title'))
    const first = cell && (cell.empty ? blank(cell) : ringed(h('span', { class: 'f-number' }, textOf(cell)), cell.circle, 'mobile', id))
    const second = more && (more.empty ? blank(more) : h('small', {}, ringed(h('span', {}, textOf(more)), true, more.field, id)))
    return cellOf([first, said('mobile') ?? second], { class: 'f-mobile' })
  }
  const views: Partial<Record<Field, () => HTMLElement>> = {
    number: () => {
      const cell = find('number')!
      return cellOf([ringed(h('span', { class: cell.empty ? 'f-hole' : '' }, textOf(cell)), cell.circle, 'number', id)], { class: 'f-no' })
    },
    photo: () => cellOf([ringed(h('span', {}, face(person, pictures)), find('photo')!.circle, 'photo', id)], { class: 'f-photo' }),
    nameAr: () => name('nameAr'),
    nameEn: () => name('nameEn'),
    mobile,
  }
  return columns.map(column => views[column]!())
}

function slim({ cells, note, tick, id }: Row, person: Person, { lang, columns, size, chosen, pictures }: Look): Inside[] {
  const field = nameFieldOf(person, lang), own = field === 'nameAr' ? 'ar' : 'en', phone = size === 'phone'
  const other = field === 'nameAr' ? 'nameEn' : 'nameAr', wrong = cells.filter(({ circle }) => circle)
  const isWrong = (field: Field): boolean => wrong.some(cell => cell.field === field)
  const title = person[TITLES[field]]
  const name = h('span', { class: `f-name${isWrong(field) ? ' f-round' : ''}`, role: 'gridcell' },
    ringed(h('b', { lang: own, dir: dirOf(field) }, h('span', {}, person[field] ?? '')), isWrong(field), field, id),
    note ? h('small', { class: note.sure ? 'f-wrong' : 'f-ask' }, note.text) : title && h('small', { lang: own, dir: dirOf(field) }, title))

  const first = wrong.find(cell => cell.field !== 'photo' && cell.field !== field)
  const end = (): Inside => {
    if (first?.empty) return ringed(h('span', { class: 'f-hole' }), true, first.field, id)
    if (first) return ringed(h('span', {}, h('bdi', { dir: first.dir }, phone ? first.text : briefly(first))), true, first.field, id)
    if (!phone || tick !== undefined) return undefined
    // A row of a phone has no other way to the form than this button: there is no second click and no F2.
    if (chosen) return h('button', { class: 'quiet f-pen', 'data-key': 'pen', 'aria-label': words().edit }, icon('edit'))
    const second = { class: 'f-other', lang: other === 'nameAr' ? 'ar' : 'en', dir: dirOf(other) }
    return person[other] && !isWrong(field) && h('span', second, person[other])
  }
  const shown = end()
  return [
    columns.includes('photo') &&
      h('span', { role: 'gridcell', class: 'f-photo' }, ringed(h('span', {}, face(person, pictures)), isWrong('photo'), 'photo', id)),
    name,
    shown && h('span', { role: 'gridcell', class: 'f-end' }, shown),
  ]
}
