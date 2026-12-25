// The five days for the calendar of a person (iCalendar, .ics). Nothing about the office or its people is in the file.
import { safe } from './contact.ts'
import type { Coming } from './occasions.ts'
import { MOON } from './say.ts'
import type { Lang } from './text.ts'
import { DAYS } from './words.ts'

/** Whole days, each with a reminder one week before: that is early enough for the greetings. */
export function calendarOf(coming: Coming[], lang: Lang): string {
  const plain = (day: string) => day.replaceAll('-', '')
  const next = (day: string) => new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10)
  const events = coming.flatMap(({ day, date, expected }) => [
    'BEGIN:VEVENT',
    `UID:${day}-${date}@zumala`,
    `DTSTAMP:${plain(date)}T000000Z`,
    `DTSTART;VALUE=DATE:${plain(date)}`,
    `DTEND;VALUE=DATE:${plain(next(date))}`,
    `SUMMARY:${safe(DAYS[day].name[lang])}`, ...(expected ? [`DESCRIPTION:${safe(MOON[lang])}`] : []), 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(DAYS[day].name[lang])}`, 'TRIGGER:-P7D', 'END:VALARM', 'END:VEVENT',
  ])
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Zumala//EN', ...events, 'END:VCALENDAR', ''].map(folded).join('\r\n')
}

/** A line of this format has at most 75 bytes. The rest goes on in the next line, after a space. */
function folded(line: string): string {
  const lines = ['']
  for (const sign of line) {
    if (new TextEncoder().encode(lines.at(-1)! + sign).length > 74) lines.push('')
    lines[lines.length - 1] += sign
  }
  return lines.join('\r\n ')
}
