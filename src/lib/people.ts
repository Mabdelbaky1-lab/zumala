// Rows -> people, with the columns as a person confirmed them.
import { NAME_PARTS, type NamePart, type Reading } from './columns.ts'
import { wasArabic } from './decode.ts'
import { FIELDS, type Field, type Person } from './person.ts'
import { isCut, splitPhone } from './phone.ts'
import { clean, fold, hasArabic, hasLatin } from './text.ts'

export type LeftOut = { row: number; why: 'no-name' | 'total' | 'heading-again' | 'no-person' } // row: as Excel counts, from 1
export type Taken = { people: Person[]; leftOut: LeftOut[] }

const TOTAL = /^(المجموع|الاجمالي|اجمالي|العدد|total|count|sum)( |$)/
/** How people write "there is none". NA alone may be a name. */
const NOTHING = /^(لا ?يوجد|لا ينطبق|غير متوفر|بدون|none|nil|null|n a|not (available|applicable))$/
/** "قسم المبيعات" between the people, and "Prepared by: …" below them. They stand alone in their row. */
const GROUP = /^(قسم|اداره|فرع|شوون|وحده|قطاع)( |$)|(^| )(department|dept|division|section|branch)$/, NOTE = /[:：…]|\.{3}/
/** "1. Huda", "٢- أحمد", "• Lina": a list has counted them, and nobody is called so. */
const COUNTED = /^\s*([\d٠-٩]{1,4}\s*[.)–-]|[•·*–-])\s*(?=\p{L})/u
/** محـــمد is محمد, stretched to fill a cell. At the end of a word the line belongs to the letter: هـ. */
const STRETCHED = /([ء-ي\u064B-\u0652])ـ+(?=[ء-ي])/g
const nameIn = (cell: string): string => cell.replace(COUNTED, '').replace(STRETCHED, '$1')
/** Mail programs copy more than the address: "Huda Al-Warraq <huda@example.com>;" */
const addressIn = (cell: string): string =>
  cell.replace(/^[^<]*<([^<>\s]+@[^<>\s]+)>[^<]*$/, '$1').replace(/^\s*mailto:/i, '').replace(/[;,،\s]+$/, '')

/** "Total Quality" is a department. A sum has nobody's name or address beside it, only "64" or "64 employees". */
const isSomebody = ({ nameAr, nameEn, email = '', mobile = '', phone = '' }: Partial<Record<Field, string>>): boolean =>
  [nameAr, nameEn].some(name => name && !/\p{N}/u.test(name) && !TOTAL.test(fold(name)))
  || email.includes('@') || [mobile, phone].some(number => (number.match(/\p{N}/gu) ?? []).length > 6)

export function takePeople(rows: string[][], { firstRow, columns }: Reading): Taken {
  const people: Person[] = [], leftOut: LeftOut[] = []
  const headings = columns.map(column => fold(column.heading))
  rows.slice(firstRow).forEach((cells, i) => {
    const row = firstRow + i + 1
    if (cells.every(cell => !cell.trim())) return
    if (headings.some(Boolean) && cells.every((cell, i) => fold(cell) === headings[i])) {
      return void leftOut.push({ row, why: 'heading-again' })
    }
    const person = read(cells)
    if (TOTAL.test(fold(cells.find(cell => cell.trim())!)) && !isSomebody(person)) leftOut.push({ row, why: 'total' })
    else if (!person.nameAr && !person.nameEn && !person.email && !person.number && !person.mobile) leftOut.push({ row, why: 'no-name' })
    else if (standsAlone(cells, person)) leftOut.push({ row, why: 'no-person' })
    else people.push({ id: `p${people.length + 1}`, ...person })
  })
  return { people, leftOut }

  /** One text and nothing else in the row, or the same text in all of its cells because they are merged: a heading or a note. */
  function standsAlone(cells: string[], person: Partial<Record<Field, string>>): boolean {
    const filled = cells.filter(cell => cell.trim()), name = person.nameAr ?? person.nameEn ?? ''
    if (filled.length > 2 && filled.every(cell => cell === filled[0])) return true
    const rest = Object.entries(person).filter(([field]) => !field.startsWith('name'))
    return NOTE.test(name) ? !rest.some(([, value]) => /\d|@/.test(value))
      : !rest.length && GROUP.test(fold(name)) && columns.some(({ use }) => !use.startsWith('name') && use !== 'skip')
  }

  function read(cells: string[]): Partial<Record<Field, string>> {
    const person: Partial<Record<Field, string>> = {}, parts: Record<'Ar' | 'En', Partial<Record<NamePart, string>>> = { Ar: {}, En: {} }
    const put = (field: Field, value: string) => { if (value) person[field] ||= value }
    columns.forEach(({ use }, i) => {
      const cell = cells[i] ?? ''
      // ######## was a number in Excel, and the checks have to say so
      const cut = (use === 'mobile' || use === 'phone' || use === 'number') && isCut(cell)
      // "-" is how people write "nothing"
      if (use === 'skip' || use === 'private' || (!cut && !/[\p{L}\p{N}]/u.test(cell)) || NOTHING.test(fold(cell))) return
      const names = use.startsWith('name') || NAME_PARTS.includes(use as NamePart)
      if (names ? !/\p{L}|\?{2}/u.test(cell) : /^na$/i.test(cell.trim())) return
      const text = names ? nameIn(cell) : use === 'email' ? addressIn(cell) : cell
      if (use === 'name' || use === 'title' || use === 'dept') {
        const { ar, en } = byLanguage(text, use === 'name')
        put(`${use}Ar`, ar)
        put(`${use}En`, en)
      } else if (NAME_PARTS.includes(use as NamePart)) parts[wasArabic(text) ? 'Ar' : 'En'][use as NamePart] ||= clean(text)
      else put(use as Field, clean(text))
    })
    for (const language of ['Ar', 'En'] as const) {
      put(`name${language}`, NAME_PARTS.map(part => parts[language][part] ?? '').filter(Boolean).join(' '))
    }
    const { phone, ext } = splitPhone(person.phone ?? '')
    if (ext && fold(person.ext ?? ext) === fold(ext)) Object.assign(person, { phone, ext: person.ext ?? ext })
    return Object.fromEntries(FIELDS.filter(field => person[field]).map(field => [field, person[field]]))
  }
}

/** Some lists write both languages into one cell: "هدى الحربي / Huda Al-Harbi". A title like "مدير IT" stays whole. */
export function byLanguage(cell: string, isName = false): { ar: string; en: string } {
  const halves = cell.split(/[\n\r/|()]|\s[-–—]\s/).map(clean).filter(Boolean)
  const ar = halves.filter(hasArabic), en = halves.filter(half => !hasArabic(half) && hasLatin(half))
  if (ar.length && en.length) return { ar: ar.join(' '), en: en.join(' ') }
  const whole = clean(cell)
  if (isName && hasArabic(whole) && hasLatin(whole)) {
    const words = whole.split(' ')
    return { ar: words.filter(hasArabic).join(' '), en: words.filter(word => !hasArabic(word) && hasLatin(word)).join(' ') }
  }
  return wasArabic(whole) ? { ar: whole, en: '' } : { ar: '', en: whole }
}

/** The list the other way round: rows for an Excel file that a person can go on working with. */
export function rowsOf(people: Person[], headings: Record<Field, string>): string[][] {
  const used = FIELDS.filter(field => people.some(person => person[field]))
  return [used.map(field => headings[field]), ...people.map(person => used.map(field => person[field] ?? ''))]
}
