// Phone numbers of eight countries: what is right, what is one digit short, and what nobody can know.
// Rule of this file: no false alarms. A number is only called wrong when the numbering plan says so.
//
// Sources, all read in December 2026 (ITU = national plans at itu.int/oth/T0202):
//   Saudi Arabia   ITU, 26 July 2026 (mobile 5x, 9 digits); stc interconnection offer, October 2025
//                  (1x landlines, 9200 and 800 numbers)
//   Emirates       ITU, 9 June 2009; Wikipedia for the newer mobile codes 52, 53, 54, 57 and 58
//   Kuwait         ITU, 30 August 2021          Qatar   ITU, 27 March 2023
//   Bahrain        ITU, 14 December 2023        Oman    ITU, 14 September 2025
//   Egypt          ITU, 10 September 2017; NTRA talk at an ITU workshop, 16 December 2024
//   Jordan         ITU, 23 June 2020; Wikipedia for the area codes
import { clean, hasArabic, latinDigits } from './text.ts'

export type Country = 'SA' | 'AE' | 'KW' | 'QA' | 'BH' | 'OM' | 'EG' | 'JO'
type Kind = 'mobile' | 'landline' | 'other'

/** begins: the first digits after the country code. digits: how many there must be. groups: how people write it. */
type Rule = { begins: RegExp; digits: number; kind: Kind; groups: number[] }
type Plan = { code: string; zero: boolean; rules: Rule[] } // zero: inside the country people dial 0 first

const rule = (begins: RegExp, digits: number, kind: Kind, ...groups: number[]): Rule => ({ begins, digits, kind, groups })
const eightDigits = (code: string, mobile: RegExp, landline: RegExp): Plan =>
  ({ code, zero: false, rules: [rule(mobile, 8, 'mobile', 4, 4), rule(landline, 8, 'landline', 4, 4)] })

export const PLANS: Record<Country, Plan> = {
  SA: {
    code: '966',
    zero: true,
    rules: [
      rule(/^5/, 9, 'mobile', 2, 3, 4), rule(/^1[1-9]/, 9, 'landline', 2, 3, 4),
      rule(/^9200/, 9, 'other', 4, 5), rule(/^800/, 10, 'other', 3, 3, 4),
    ],
  },
  AE: {
    code: '971',
    zero: true,
    rules: [
      rule(/^5/, 9, 'mobile', 2, 3, 4), rule(/^600/, 9, 'other', 3, 6), rule(/^[2-4679](?!00)/, 8, 'landline', 1, 3, 4),
    ],
  },
  KW: eightDigits('965', /^([569]|41)/, /^2/),
  QA: eightDigits('974', /^[3567]/, /^4/),
  BH: eightDigits('973', /^3/, /^1/),
  OM: eightDigits('968', /^[79]/, /^2/),
  EG: {
    code: '20',
    zero: true,
    rules: [
      rule(/^1[0125]/, 10, 'mobile', 2, 4, 4), rule(/^2/, 9, 'landline', 1, 4, 4),
      rule(/^3/, 8, 'landline', 1, 3, 4), rule(/^(13|4[05-8]|5[05]|6[2-9]|8[2-8]|9[2-7])/, 9, 'landline', 2, 3, 4),
    ],
  },
  JO: {
    code: '962',
    zero: true,
    rules: [
      rule(/^7/, 9, 'mobile', 1, 4, 4), rule(/^[2356]/, 8, 'landline', 1, 3, 4),
    ],
  },
}

export type Phone = {
  // example: +966 00 …, which nobody has. unsure: not checked, and never marked as wrong
  state: 'empty' | 'fine' | 'example' | 'short' | 'long' | 'damaged' | 'unsure'
  by: number          // digits missing (short) or too many (long)
  show: string        // how to print it: "+966 52 200 0967". Anything that is not surely right stays as typed.
  dial?: string       // for a link: "+966522000967"
  country?: Country
  kind?: Kind
  digits?: [number, number]  // how many it has after the country code, and how many it needs: "8 of 9 digits"
}

const EXTENSION = /[\s,;(]{0,9}(?:ext(?:ension)?\.?|x|#|تحويلة|تحويله|داخلي|داخلية)[\s.:]*(\d{1,6})\)?$/i
const DAMAGED = /^\d(?:[.,]\d+)?e\+?\d{1,2}$/i // 9.66E+11: Excel shows a long number like this, and the digits are gone
const CUT = /^(#{2,}|\d(?:[.,]\d+)?e\+\d{1,3})$/i
/** What Excel hands over in place of a number that did not fit into its column: 9.66E+11 or ########. */
export const isCut = (text: string): boolean => CUT.test(latinDigits(clean(text)).replace(/\s/g, ''))
const ABROAD = /^[\s(]*(?:\+|00)/

/** The number and the extension of "011 123 4567 ext 4518", both as they were typed. */
export function splitPhone(typed: string): { phone: string; ext: string } {
  const end = EXTENSION.exec(latinDigits(typed))?.index ?? typed.length
  return { phone: typed.slice(0, end).trim(), ext: typed.slice(end).match(/\p{N}+/u)?.[0] ?? '' }
}

/**
 * Reads a number the way a person would who works in the home country. sample: our own sample is open, and there an example
 * number is right.
 */
export function readPhone(typed: string, home: Country = 'SA', sample = false): Phone {
  const show = clean(typed), as = (state: Phone['state'], by = 0): Phone => ({ state, by, show })
  let rest = latinDigits(show)
  if (!rest) return as('empty')
  if (isCut(rest) || DAMAGED.test(rest.replace(/\s/g, ''))) return as('damaged')

  const { phone } = splitPhone(show), tail = show.slice(phone.length).trim()
  rest = rest.slice(0, phone.length)
  if (/[^\d\s+().\-\u2010-\u2015]/.test(rest) || (rest.match(/\+/g) ?? []).length > 1) return as('unsure') // words, or two numbers

  const typedDigits = rest.replace(/\D/g, ''), abroad = ABROAD.test(rest)
  const found = abroad ? withCode(typedDigits.replace(/^00/, '')) : withoutPlus(typedDigits, home)
  if (!found) return as('unsure')

  const { country, national } = found, { code } = PLANS[country]
  const example = /^00/.test(national) // +966 00 123 4567: no country of the table gives such a number to anybody
  const match = example ? { ...PLANS[country].rules[0]!, kind: undefined } : PLANS[country].rules.find(r => r.begins.test(national))
  if (!match) return { ...as('unsure'), country }
  const by = national.length - match.digits
  const digits: [number, number] = [national.length, match.digits]
  if (by) return { ...as(by < 0 ? 'short' : 'long', Math.abs(by)), country, digits }

  const local = match.kind === 'other' // 9200 and 800 numbers are dialled without a country code
  const grouped = group(national, match.groups)
  return {
    state: example && !sample ? 'example' : 'fine',
    by: 0,
    country,
    digits,
    ...(match.kind && { kind: match.kind }),
    dial: local ? national : `+${code}${national}`,
    show: example ? show : `${local ? '' : `+${code} `}${grouped} ${latinDigits(tail)}`.trim(),
  }
}

/** What a phone dials for a printed number: without the extension. Nothing when it is not clearly one number. */
export function toDial(shown: string): string | undefined {
  const number = latinDigits(splitPhone(clean(shown)).phone), known = ABROAD.test(number) ? readPhone(number).dial : undefined
  return known ?? (/^\+?[\d ().-]{5,24}$/.test(number) ? number.replace(/[^+\d]/g, '') : undefined)
}

type Found = { country: Country; national: string }
const COUNTRIES = Object.keys(PLANS) as Country[]
const national = (country: Country, digits: string): Found =>
  ({ country, national: PLANS[country].zero && !digits.startsWith('00') ? digits.replace(/^0/, '') : digits }) // +966 050… is common

/** After a plus sign. A country that is not in our table is somebody else's plan, so it is never judged. */
function withCode(digits: string): Found | undefined {
  const country = COUNTRIES.find(c => digits.startsWith(PLANS[c].code))
  return country && national(country, digits.slice(PLANS[country].code.length))
}

/** Digits only: 0522000967, 522000967 (Excel took the zero), 966522000967, or a number of a neighbour. */
function withoutPlus(digits: string, home: Country): Found | undefined {
  const fits = ({ country, national }: Found) => PLANS[country].rules.some(r => r.begins.test(national) && r.digits === national.length)
  const { code, zero } = PLANS[home], here = national(home, digits)
  if (fits(here)) return here
  if (digits.startsWith(code) && digits.length - code.length > 6) return national(home, digits.slice(code.length))
  const neighbour = withCode(digits)
  if (neighbour && fits(neighbour)) return neighbour
  if (zero && !digits.startsWith('0') && digits.length < 9) return undefined // an extension, or a number with its start missing
  return digits.length > 6 ? here : undefined
}

function group(digits: string, sizes: number[]): string {
  let at = 0
  return sizes.map(size => digits.slice(at, (at += size))).join(' ')
}

/** The home country: the one that most numbers of the list belong to. A number typed without its code says more. */
export function homeOf(numbers: string[]): Country {
  const votes = COUNTRIES.map(country => numbers.reduce((sum, number) => {
    const phone = readPhone(number, country, true) // an example number has a country too
    return phone.state === 'fine' && phone.country === country ? sum + (ABROAD.test(latinDigits(number)) ? 1 : 2) : sum
  }, 0))
  return COUNTRIES[votes.indexOf(Math.max(...votes))]!
}

/** 1990-01-01, 23/11/1985, 19900101 */
const DATE = /^((1[34]|19|20)\d\d([-./])[0-3]?\d\3[0-3]?\d|[0-3]?\d([-./])[0-3]?\d\4(1[34]|19|20)\d\d|(19|20)\d\d(0[1-9]|1[0-2])[0-3]\d)$/
/** Is this column of a list full of phone numbers? Used when a list has no headings. */
export const looksLikePhone = (text: string): boolean =>
  !DATE.test(latinDigits(text).trim()) && !hasArabic(text) && /^[\d\s+().\-]{7,22}$/.test(latinDigits(text).trim()) && latinDigits(text).replace(/\D/g, '').length > 6
