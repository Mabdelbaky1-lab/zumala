// A person as a contact (vCard 3.0): for the QR code on the card and for the phone book of a colleague.
import type { Details } from './person.ts'
import { toDial } from './phone.ts'
import { withoutMarks, type Lang } from './text.ts'

/** Commas, semicolons, backslashes and line breaks have a meaning in this format, so typed ones are marked. */
export const safe = (text: string): string =>
  withoutMarks(text).replaceAll('\u00A0', ' ').replace(/[\\;,]/g, '\\$&').replace(/\r?\n|\r/g, '\\n')

/** A web address as a phone opens it: without the marks for its order in a line. One that was typed with its beginning keeps that one. */
export const addressIn = (text: string): string => withoutMarks(text).replace(/^https:\/\/(?=https?:\/\/)/i, '')

/** Whoever has no name in the wanted language is there with the other one. Nobody is left out of the phone book. */
export function contactCard(who: Details, wanted: Lang = 'en', web = ''): string {
  const [name, title, office, first, rest] = who.nameAr && (wanted === 'ar' || !who.nameEn)
    ? [who.nameAr, who.titleAr, who.officeAr, who.firstAr, who.restAr]
    : [who.nameEn, who.titleEn, who.officeEn, who.firstEn, who.restEn]
  const line = (key: string, value = '') => (value ? [`${key}:${safe(value)}`] : [])
  if (!name) return ''
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${safe(rest ?? '')};${safe(first ?? '')}`,
    ...line('FN', name),
    ...line('ORG', office),
    ...line('TITLE', title),
    ...line('TEL;TYPE=CELL', toDial(who.mobile ?? '')),
    ...line('TEL;TYPE=WORK', toDial(who.phone ?? '')),
    ...line('EMAIL', who.email),
    ...line('URL', web && addressIn(`https://${web}`)),
    'END:VCARD',
    '',
  ].join('\r\n')
}

/**
 * The same for the code on a card, with the web address of the office. Every letter makes the squares of a code smaller, and Arabic letters
 * count twice, so its lines end with one sign and not with two.
 */
export const contactInCode = (who: Details, wanted: Lang): string =>
  contactCard(who, wanted, who.web).trimEnd().replaceAll('\r\n', '\n')
