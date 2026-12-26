// The five occasions of the year as one file, for the calendar of whoever sends the greetings. Each has a reminder a week before.
import { calendarOf, fileName, occasionsFrom, save, today } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { words } from '../dom.ts'

export function saveCalendar({ doc: { settings: { greeting } }, view: { lang } }: Store): void {
  const days = calendarOf(occasionsFrom(today(), greeting.dates), lang)
  const file = new Blob([days], { type: 'text/calendar' }) // so a phone knows where to open it
  save(file, fileName(words().slips.greeting.calendarFile, '.ics'))
}
