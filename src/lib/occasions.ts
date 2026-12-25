// The five days for greeting cards, found with the calendars that are built into every browser. Nobody is asked for a date.
// The moon has the last word: Ramadan and the two Eids can begin a day earlier or later, so the office can set their date.

export type Occasion = 'ramadan' | 'fitr' | 'adha' | 'national' | 'founding'
/** Days as text, 2027-02-08, the way a date field gives them. A Date would slip to the day before in some time zones. */
export type Day = string

/**
 * on: day and month, in the Umm al-Qura calendar for the days that follow the moon, in the common calendar for the other two.
 * days: how long after its first day it still counts as the next one.
 */
const RULES: Record<Occasion, { moon: boolean; on: string; days: number }> = {
  ramadan: { moon: true, on: '9-1', days: 28 },
  fitr: { moon: true, on: '10-1', days: 3 },
  adha: { moon: true, on: '12-10', days: 3 },
  national: { moon: false, on: '9-23', days: 3 },
  founding: { moon: false, on: '2-22', days: 3 },
}
export const OCCASIONS = Object.keys(RULES) as Occasion[]

/** expected: the date follows the moon. inDays: 0 is today, below 0 it has begun. */
export type Coming = { day: Occasion; date: Day; inDays: number; expected: boolean }

const ONE_DAY = 86_400_000
const toTime = (day: Day): number => Date.parse(day + 'T00:00:00Z')
const toDay = (time: number): Day => new Date(time).toISOString().slice(0, 10)
/** The day on the calendar at the wall of the person, not in London. */
export const today = (now = new Date()): Day => toDay(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
export const isDay = (value: unknown): value is Day =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(toTime(value)) && toDay(toTime(value)) === value

/**
 * All five days, the next one first. set: dates that the office put in by hand after the moon was seen. One counts
 * for its own year only: next year the calendar decides again.
 */
export function occasionsFrom(from: Day, set: Partial<Record<Occasion, Day>> = {}): Coming[] {
  const start = toTime(from)
  const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', timeZone: 'UTC' })
  const found = new Map<Occasion, Coming>()
  for (let time = start - 31 * ONE_DAY; found.size < OCCASIONS.length && time < start + 400 * ONE_DAY; time += ONE_DAY) {
    const date = new Date(time), { month, day } = Object.fromEntries(hijri.formatToParts(date).map(part => [part.type, part.value]))
    for (const name of OCCASIONS) {
      const { moon, on, days } = RULES[name]
      if (found.has(name) || on !== (moon ? `${month}-${day}` : `${date.getUTCMonth() + 1}-${date.getUTCDate()}`)) continue
      const own = set[name], begins = moon && own && isDay(own) && Math.abs(toTime(own) - time) <= 3 * ONE_DAY ? toTime(own) : time
      if (begins + days * ONE_DAY >= start) {
        found.set(name, {
          day: name,
          date: toDay(begins),
          inDays: Math.round((begins - start) / ONE_DAY),
          expected: moon && begins === time,
        })
      }
    }
  }
  return [...found.values()].sort((a, b) => a.inDays - b.inDays)
}

/** The last day on which a greeting is offered to the colleagues: the end of Ramadan, or ten days after the other days. */
export const offeredUntil = ({ day, date }: Pick<Coming, 'day' | 'date'>): Day =>
  toDay(toTime(date) + (day === 'ramadan' ? 29 : 10) * ONE_DAY)

/** A number stays with its word and a date stays on one line: no-break spaces. */
export const together = (text: string): string => text.replaceAll(' ', '\u00A0')

/**
 * A date in words: 23 December 2026, 23 ديسمبر 2026. short: without the year, for a day that is near. both: in Arabic with both
 * calendars, 14 رجب 1448هـ الموافق 23 ديسمبر 2026م.
 */
export function written(day: Day, lang: 'ar' | 'en', how?: 'short' | 'both'): string {
  const show = (locale: string) =>
    together(new Intl.DateTimeFormat(locale, {
      day: 'numeric', month: 'long', year: how === 'short' ? undefined : 'numeric', timeZone: 'UTC',
    }).formatToParts(toTime(day)).filter(part => part.type !== 'era').map(part => part.value).join('').trim())
  if (lang === 'en') return show('en-GB')
  const common = show('ar-SA-u-ca-gregory-nu-latn')
  return how === 'both' ? `${show('ar-SA-u-ca-islamic-umalqura-nu-latn')}هـ الموافق ${common}م` : common
}
