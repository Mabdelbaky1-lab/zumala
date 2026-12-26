// What a row of the list says, as plain data. How it looks is up to list.ts.
import { nameOf, readPhone, sentence, type Country, type Dir, type Field, type Lang, type Person, type Problem } from '../../lib/index.ts'
import { OPEN } from '../open.ts'
import { TEXTS } from '../texts.ts'

/** empty: this detail is missing. circle: it is certainly wrong, or it certainly should be there. */
export type Cell = { field: Field; text: string; dir: Dir; empty: boolean; circle: boolean }
/**
 * note: the first mistake in words. It stands in the place of the detail "at" when that one is empty, and else below it.
 * tick: gets a certificate, only while these are given out. spoken: everything that a screen reader says.
 */
export type Row = {
  id: string
  cells: Cell[]
  note?: { text: string; sure: boolean; at: Field }
  tick?: boolean
  spoken: string
}

const ROOM = 19 // letters of an address that fit below a number
/** shown: the details in the order of the columns. Another one that is certainly wrong is added at the end. */
export function rowOf(
  person: Person,
  problems: readonly Problem[],
  shown: readonly Field[],
  lang: Lang,
  ticked?: readonly string[],
  { home, sample }: { home?: Country; sample?: boolean } = {},
): Row {
  const tick = OPEN.certificate && ticked ? ticked.includes(person.id) : undefined
  const own = ticked ? [] : problems.filter(problem => problem.person === person.id), sure = own.filter(problem => problem.sure)
  const said = [...sure, ...own.filter(problem => !problem.sure)]
  // Both names are too long, and the library says so once. The circle goes around the one that stands first.
  const wrong = new Set(sure.map(({ code, field }) => (code === 'name.long' ? nameFieldOf(person, lang) : field as Field)))
  const cells = [...new Set([...shown, ...wrong])].map((field): Cell => {
    const value = person[field] ?? '', circle = wrong.has(field)
    const text = isPhone(field) ? readPhone(value, home, sample).show : field === 'email' ? endOf(value) : value
    return { field, text, dir: dirOf(field), empty: !value, circle }
  })
  const name = nameFieldOf(person, lang), notes = said.map(problem => sentence(problem).label[lang])
  const spoken = [
    person.number,
    nameOf(person, lang),
    name === 'nameAr' ? person.titleAr : person.titleEn,
    shown.includes('mobile') && cells.find(({ field }) => field === 'mobile')!.text,
    ...notes,
    tick !== undefined && TEXTS[lang].slips.certificate[tick ? 'yes' : 'no'],
  ]
  return {
    id: person.id,
    cells,
    ...(said[0] && { note: { text: notes[0]!, sure: said[0].sure, at: placeOf(cells, said[0].field as Field) ?? name } }),
    ...(tick !== undefined && { tick }),
    spoken: spoken.filter(Boolean).join(lang === 'ar' ? '، ' : ', '),
  }
}

export const dirOf = (field: Field): Dir => (/Ar$/.test(field) ? 'rtl' : 'ltr')
const isPhone = (field: Field): boolean => field === 'mobile' || field === 'phone'
/** Of a long address the end is shown, because that is where most mistakes are. */
const endOf = (address: string): string => (address.length > ROOM ? `…${address.slice(1 - ROOM)}` : address)

/** The name that stands first in the row: in the language of the page, or in the other one when there is none. */
export const nameFieldOf = ({ nameAr, nameEn }: Person, lang: Lang): 'nameAr' | 'nameEn' =>
  (lang === 'ar' ? nameAr || !nameEn : !nameEn && nameAr) ? 'nameAr' : 'nameEn'

/** Words fit into the place of a missing detail, except where a photo or a short number stands, and below a phone number. */
function placeOf(cells: Cell[], field: Field): Field | undefined {
  const cell = cells.find(one => one.field === field)
  if (cell?.empty ? field !== 'photo' && field !== 'number' : isPhone(field)) return cell?.field
}

/** A wrong detail where there is little room: a phone number without its country, and of an address what comes after the name. */
export function briefly({ field, text }: Cell): string {
  if (field === 'email') return text.slice(Math.max(0, text.lastIndexOf('@')))
  return isPhone(field) ? text.replace(/^\+\d+ /, '') : text
}
