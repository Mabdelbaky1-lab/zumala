// What the box below a row says about a mistake, and what becomes of the words that are typed into it, as plain data.
import {
  FIELD_NAMES, firstNameOf, nameOf, question, sentence, shortName, type Dir, type Field, type Lang, type Person, type Problem,
} from '../../lib/index.ts'
import { TEXTS } from '../texts.ts'
import { dirOf } from './row.ts'

/** A field of the box. short: what is typed in it is the short form of a name, and the full name stays. */
export type Typed = { person: string; field: Field; short?: boolean; label: string; value: string; dir: Dir }
type Entry = Pick<Typed, 'person' | 'field' | 'short' | 'value'>
/**
 * title: what is wrong. help: why, or what would be right. main: the words on the large button. take: puts this value in the place of
 * the wrong one. keep: the way out, which leaves everything as it is. ask: a question to the person, ready to paste into a chat.
 */
export type Box = {
  problem: Problem
  title: string
  help?: string
  fields: Typed[]
  main: string
  take?: { label: string; value: string }
  keep?: string
  ask?: { label: string; text: string }
}

/** last: no other mistake follows. */
export function boxOf(problem: Problem, people: Person[], lang: Lang, last: boolean): Box {
  const t = TEXTS[lang], { code, fix } = problem, person = people.find(({ id }) => id === problem.person)!
  const { reason, help, take, keep, drop } = sentence(problem, people), wish = question(problem, person)
  const photo = code === 'photo.small' ? t.box.larger : code.startsWith('photo.') && t.box.choose
  return {
    problem,
    title: reason[lang],
    ...(help && { help: help[lang] }),
    fields: fieldsFor(problem, people, person, lang),
    main: drop?.[lang] ?? (photo || (last ? t.save : t.saveNext)),
    ...(take && fix && { take: { label: take[lang], value: fix } }),
    ...(keep && { keep: keep[lang] }),
    ...(wish && { ask: { label: t.ask(firstNameOf(person, lang)), text: wish[lang] } }),
  }
}

function fieldsFor({ code, field, others = [] }: Problem, people: Person[], person: Person, lang: Lang): Typed[] {
  const wrong = fieldFor(person, field as Field, lang)
  switch (code) {
    case 'photo.missing': case 'photo.small': case 'photo.unknown': case 'person.twice': return []
    case 'number.twice': // nobody knows which of the two is wrong
      return people.filter(({ id }) => id === person.id || others.includes(id))
        .map(one => ({ ...fieldFor(one, 'number', lang), label: nameOf(one, lang) }))
    case 'name.long':
      return (lang === 'ar' ? ['nameAr', 'nameEn'] as const : ['nameEn', 'nameAr'] as const).flatMap(name => shortFor(person, name, lang))
    case 'name.ar.missing': case 'name.en.missing': { // whoever knows the name knows the job title in the same language, too
      const title = field === 'nameAr' ? 'titleAr' : 'titleEn'
      return [wrong, ...(people.some(one => one[title]) ? [fieldFor(person, title, lang)] : [])]
    }
    case 'name.lost': case 'phone.damaged': return [{ ...wrong, value: '' }] // nothing of it can be used, so nobody has to rub it out
    default: return [wrong]
  }
}
const fieldFor = (person: Person, field: Field, lang: Lang): Typed => ({
  person: person.id, field, label: FIELD_NAMES[field][lang], value: person[field] ?? '', dir: dirOf(field),
})
function shortFor(person: Person, field: 'nameAr' | 'nameEn', lang: Lang): Typed[] {
  const full = person[field], { shortAr, shortEn } = TEXTS[lang].box
  if (!full) return []
  const value = person.short?.[field] ?? shortName(full)
  return [{ ...fieldFor(person, field, lang), short: true, label: field === 'nameAr' ? shortAr : shortEn, value }]
}

/** The list with what was typed. An empty field takes the detail away. Whoever is not named stays the same object. */
export const withFix = (people: Person[], typed: Entry[]): Person[] =>
  people.map(person => typed.filter(one => one.person === person.id).reduce(withOne, person))

function withOne(person: Person, { field, short, value }: Entry): Person {
  const text = value.trim()
  if (short) return withShort(person, { ...person.short, [field]: text })
  if (text === (person[field] ?? '')) return person
  const { [field]: old, sample, ...others } = person, isRenamed = old && field.startsWith('name') // then this is nobody whom we have invented
  // A short form belongs to the name that it was made from.
  return withShort({ ...others, ...(text && { [field]: text }), ...(sample && !isRenamed && { sample }) } as Person, { ...person.short, [field]: '' })
}
function withShort({ short: _, ...person }: Person, forms: Record<string, string | undefined>): Person {
  const short = Object.fromEntries(Object.entries(forms).filter(([, form]) => form))
  return { ...person, ...(Object.keys(short).length && { short }) }
}
