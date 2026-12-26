// "Huda Al-Warraq / Majed Al-Khayyat": two people in one cell. The page says so and offers a row for each of them. It never does that
// by itself, because a name may have such a sign in it.
import type { Field, Person } from '../../lib/index.ts'

const BETWEEN = /\s*[/\\&+;|\n]\s*/, ARABIC = /[\u0600-\u06ff]/
const partsOf = (text = ''): string[] => text.split(BETWEEN).filter(part => part.trim())

/** The names of everybody in this cell. "هدى الوراق / Huda Al-Warraq" is one person in two languages, and "A/Rahman" is one name. */
function namesIn(cell = ''): string[] {
  const parts = partsOf(cell), whole = parts.every(part => /\p{L}+\s+\p{L}+/u.test(part))
  const oneScript = new Set(parts.map(part => ARABIC.test(part))).size === 1
  return parts.length > 1 && whole && oneScript ? parts : [cell]
}
const howMany = ({ nameAr, nameEn }: Person): number => Math.max(namesIn(nameAr).length, namesIn(nameEn).length)

export const sharing = (people: Person[]): Person[] => people.filter(person => howMany(person) > 1)

/** These belong to one person alone. When there is only one of them, the first gets it, and the list asks for the others. */
const OWN: readonly string[] = ['nameAr', 'nameEn', 'number', 'email', 'photo'] satisfies Field[]

/** Everybody in a row of their own. What stands there once for all of them, such as the department, goes to each. */
export function apart(people: Person[]): Person[] {
  const all = people.flatMap((person): Person[] => {
    const { id, ...texts } = person, n = howMany(person)
    if (n < 2) return [person]
    return Array.from({ length: n }, (_, i) => ({
      id,
      ...Object.fromEntries(Object.entries(texts).flatMap(([field, value]) => {
        const text = String(value), parts = partsOf(text), mine = parts.length === n ? parts[i] : OWN.includes(field) && i ? '' : text
        return mine ? [[field, mine]] : []
      })),
    }))
  })
  return all.map((person, i) => ({ ...person, id: `p${i + 1}` }))
}
