// One person of the list, and the details that can be printed about them. Plain data, saved as JSON.
import { isCut, readPhone, type Country } from './phone.ts'
import { clean, initial, ltr, splitName, type Lang } from './text.ts'

export const FIELDS = [
  'nameAr', 'nameEn', 'titleAr', 'titleEn', 'deptAr', 'deptEn', 'number', 'mobile', 'phone', 'ext', 'email', 'photo',
] as const
export type Field = typeof FIELDS[number]

/**
 * Everything as it was typed. photo is the name of a picture. version: only for a person who gets other languages than the rest.
 * short: another way to write the name on cards and greetings. smaller: on the card, rather smaller letters than a second line.
 * right: what somebody looked at and called right, see accept() in checks.ts. sample: one of the invented people that the tool opens with.
 */
export type Person = {
  id: string
  version?: Version
  short?: { nameAr?: string; nameEn?: string }
  smaller?: boolean
  right?: Record<string, string>
  sample?: true
} & Partial<Record<Field, string>>
export type Version = 'both' | 'ar' | 'en'

/** What everyone shares. home decides how a number like 0522000967 is read. pictureFolder: a public https address. */
export type Office = Partial<Record<OfficeField, string>> & { home?: Country; pictureFolder?: string }
export const OFFICE_FIELDS = ['officeAr', 'officeEn', 'addressAr', 'addressEn', 'web', 'officePhone', 'logo'] as const
export type OfficeField = typeof OFFICE_FIELDS[number]

/** Is there a QR code on this back, and which one? The words of a `when` ask for it like for a detail, but no look prints these. */
export const CODES = ['code', 'codeWeb', 'codeContact'] as const
/** The words that a look can ask for. initial and mark: the first letter of the person and of the office. */
export type Detail = Field | OfficeField | `${'first' | 'rest' | 'initial' | 'mark'}${'Ar' | 'En'}` | typeof CODES[number]
export type Details = Partial<Record<Detail, string>> & { version?: Version }

/** The staff number. What Excel left of a long one, 1E+07 or ########, is nobody's number. */
export const numberOf = ({ number = '' }: Pick<Person, 'number'>): string => (isCut(number) ? '' : number)

/**
 * What is printed: one way of writing phone numbers for all, and the parts of a name that looks use on their own. A number that
 * Excel cut short is not printed.
 */
export function detailsOf(person: Person, office: Office = {}): Details {
  const { id: _id, version, short: _short, smaller: _smaller, right: _right, sample: _sample, ...typed } = person
  const { home, pictureFolder: _folder, ...shared } = office
  const all: Partial<Record<Detail, string>> = { ...shared, ...typed }
  for (const key of Object.keys(all) as Detail[]) all[key] = clean(all[key] ?? '')
  const ar = splitName(all.nameAr ?? ''), en = splitName(all.nameEn ?? '')
  const phone = (value = '') => {
    const { state, show } = readPhone(value, home)
    return state === 'damaged' ? '' : ltr(show)
  }
  return {
    ...all, ...(version && { version }),
    firstAr: ar.first,
    restAr: ar.rest,
    firstEn: en.first,
    restEn: en.rest,
    initialAr: initial(all.nameAr ?? ''),
    initialEn: initial(all.nameEn ?? ''),
    markAr: initial(all.officeAr ?? ''), markEn: initial(all.officeEn ?? ''),
    mobile: phone(all.mobile), phone: phone(all.phone), officePhone: phone(all.officePhone),
    email: ltr(all.email ?? ''), web: ltr(all.web ?? ''), number: ltr(numberOf(all)), ext: ltr(all.ext ?? ''),
  }
}

export const nameOf = (person: Person, first: Lang = 'ar'): string =>
  (first === 'ar' ? person.nameAr || person.nameEn : person.nameEn || person.nameAr) || person.email || person.number || ''

/** How to speak to somebody: "Huda". */
export const firstNameOf = (person: Person, first: Lang = 'ar'): string => splitName(nameOf(person, first)).first || nameOf(person, first)

/**
 * The languages that a list can be made in. A list with names in one language only is made in that one, without a remark for
 * each person.
 */
export function languageOf(people: Person[]): Version {
  const some = (field: 'nameAr' | 'nameEn') =>
    people.filter(person => person[field]).length > people.filter(person => nameOf(person)).length * 0.2
  return some('nameAr') === some('nameEn') ? 'both' : some('nameAr') ? 'ar' : 'en'
}

/** Nobody gets a half-empty page because the name is missing in one language. */
export function versionFor(person: Pick<Details, 'nameAr' | 'nameEn' | 'version'>, office: Version = 'both'): Version {
  const wanted = person.version ?? office
  if (wanted !== 'en' && !person.nameAr && person.nameEn) return 'en'
  if (wanted !== 'ar' && !person.nameEn && person.nameAr) return 'ar'
  return wanted
}
